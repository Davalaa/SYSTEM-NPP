import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

const OTP_VALIDITY_MS = 15 * 60 * 1000; // 15 menit
const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditLog: AuditLogService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { role: true },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Akun Anda tidak aktif');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password);

    if (!passwordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), lastActiveAt: new Date() },
    });

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role.name,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.name,
        permissions: (user.role.permissions as Record<string, boolean>) ?? null,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // Lupa Password — ber-mediasi SUPERADMIN. Sistem belum ada integrasi
  // email/SMS, jadi OTP-nya gak dikirim ke user yang minta — cuma
  // ditampilkan di daftar SUPERADMIN (lihat listPendingPasswordResets),
  // dan SUPERADMIN yang meneruskan kodenya secara manual ke user tsb.
  // ═══════════════════════════════════════════════════════════════════

  /** Selalu balas pesan generik — jangan bocorkan apakah email terdaftar. */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && user.status === UserStatus.ACTIVE) {
      const otpCode = crypto.randomInt(100000, 1000000).toString();
      await this.prisma.passwordResetRequest.create({
        data: {
          userId: user.id,
          otpCode,
          expiresAt: new Date(Date.now() + OTP_VALIDITY_MS),
        },
      });
    }

    return {
      message:
        'Kalau email terdaftar, hubungi SUPERADMIN untuk mendapatkan kode OTP.',
    };
  }

  /** Khusus SUPERADMIN — dipanggil dari controller yang sudah cek role. */
  async listPendingPasswordResets() {
    return this.prisma.passwordResetRequest.findMany({
      where: { usedAt: null, expiresAt: { gt: new Date() } },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyOtp(email: string, otp: string) {
    const invalidMsg = 'Kode OTP tidak valid atau sudah kedaluwarsa';
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException(invalidMsg);

    const request = await this.prisma.passwordResetRequest.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!request) throw new BadRequestException(invalidMsg);

    if (request.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException(
        'Terlalu banyak percobaan salah — minta kode OTP baru',
      );
    }

    if (request.otpCode !== otp) {
      await this.prisma.passwordResetRequest.update({
        where: { id: request.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Kode OTP salah');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    await this.prisma.passwordResetRequest.update({
      where: { id: request.id },
      data: { verifiedAt: new Date(), resetToken },
    });

    return { resetToken };
  }

  async resetPassword(resetToken: string, newPassword: string) {
    const invalidMsg = 'Sesi reset password tidak valid atau sudah kedaluwarsa';
    const request = await this.prisma.passwordResetRequest.findUnique({
      where: { resetToken },
    });
    if (
      !request ||
      !request.verifiedAt ||
      request.usedAt ||
      request.expiresAt < new Date()
    ) {
      throw new BadRequestException(invalidMsg);
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: request.userId },
        data: { password: hashedPassword },
      }),
      this.prisma.passwordResetRequest.update({
        where: { id: request.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await this.auditLog.log({
      entityType: 'USER',
      entityId: user.id,
      action: 'PASSWORD_RESET',
      userId: user.id,
      userName: user.name,
      summary: `Password direset lewat alur "Lupa Password" (OTP) untuk "${user.name}"`,
    });

    return { message: 'Password berhasil diubah — silakan login dengan password baru.' };
  }
}
