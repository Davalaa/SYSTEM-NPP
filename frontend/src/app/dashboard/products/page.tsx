"use client";

import { useEffect, useState, useCallback } from "react";
import Header from "@/components/Header";
import ProductForm from "./_components/ProductForm";
import ProductTable from "./_components/ProductTable";
import UnitConversionModal from "./_components/UnitConversionModal";
import api, { downloadExcel, downloadPdf } from "@/lib/api";
import type { Product, ProductCategory } from "@/lib/types";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [unitTarget, setUnitTarget] = useState<Product | null>(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [exporting, setExporting] = useState<
    "pdf" | "excel" | "price-pdf" | "price-excel" | null
  >(null);

  useEffect(() => {
    api.get("/product-categories").then((res) => setCategories(res.data));
  }, []);

  const handleExport = async (
    type: "pdf" | "excel" | "price-pdf" | "price-excel",
  ) => {
    setExporting(type);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryId) params.set("categoryId", categoryId);
      const qs = params.toString() ? `?${params.toString()}` : "";
      if (type === "pdf") {
        await downloadPdf(`/products/export/pdf${qs}`, "daftar-produk.pdf");
      } else if (type === "excel") {
        await downloadExcel(`/products/export/excel${qs}`, "daftar-produk.xlsx");
      } else if (type === "price-pdf") {
        await downloadPdf(
          `/products/export/price-list/pdf${qs}`,
          "daftar-harga-produk.pdf",
        );
      } else {
        await downloadExcel(
          `/products/export/price-list/excel${qs}`,
          "daftar-harga-produk.xlsx",
        );
      }
    } catch {
      alert("Gagal mengunduh daftar produk");
    } finally {
      setExporting(null);
    }
  };

  const fetchProducts = useCallback(async () => {
    setLoading(true);

    try {
      const res = await api.get("/products", {
        params: {
          search: search || undefined,
          categoryId: categoryId || undefined,
        },
      });

      setProducts(res.data);
    } finally {
      setLoading(false);
    }
  }, [search, categoryId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSubmit = async (data: Partial<Product>) => {
    if (editTarget) {
      await api.put(`/products/${editTarget.id}`, data);
    } else {
      await api.post("/products", data);
    }

    setShowForm(false);
    setEditTarget(null);
    fetchProducts();
  };

  const handleEdit = (product: Product) => {
    setEditTarget(product);
    setShowForm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;

    setDeleteError("");
    setDeleteLoading(true);

    try {
      await api.delete(`/products/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message ?? "Gagal menghapus produk");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <Header title="Master Produk" />

      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <input
              type="text"
              placeholder="Cari produk..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-80 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none"
            />

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <p className="text-sm text-gray-500">
              Total:{" "}
              <span className="font-medium text-gray-800">
                {products.length}
              </span>{" "}
              produk
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => handleExport("pdf")}
              disabled={exporting !== null}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              title="Export lengkap (harga beli + harga jual) untuk internal"
            >
              {exporting === "pdf" ? "Mengunduh..." : "📄 Export PDF"}
            </button>
            <button
              onClick={() => handleExport("excel")}
              disabled={exporting !== null}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              title="Export lengkap (harga beli + harga jual) untuk internal"
            >
              {exporting === "excel" ? "Mengunduh..." : "📊 Export Excel"}
            </button>
            <button
              onClick={() => handleExport("price-pdf")}
              disabled={exporting !== null}
              className="rounded-lg border border-purple-300 px-4 py-2 text-sm font-medium text-purple-600 hover:bg-purple-50 disabled:opacity-50"
              title="Daftar harga untuk customer (cuma harga jual, tanpa harga beli)"
            >
              {exporting === "price-pdf" ? "Mengunduh..." : "🏷️ Harga (PDF)"}
            </button>
            <button
              onClick={() => handleExport("price-excel")}
              disabled={exporting !== null}
              className="rounded-lg border border-purple-300 px-4 py-2 text-sm font-medium text-purple-600 hover:bg-purple-50 disabled:opacity-50"
              title="Daftar harga untuk customer (cuma harga jual, tanpa harga beli)"
            >
              {exporting === "price-excel" ? "Mengunduh..." : "🏷️ Harga (Excel)"}
            </button>
            <button
              onClick={() => {
                setEditTarget(null);
                setShowForm(true);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Tambah Produk
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <ProductTable
            products={products}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            onManageUnits={setUnitTarget}
          />
        )}
      </div>

      {showForm && (
        <ProductForm
          initial={editTarget}
          allProducts={products}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowForm(false);
            setEditTarget(null);
          }}
        />
      )}

      {unitTarget && (
        <UnitConversionModal
          product={unitTarget}
          onClose={() => {
            setUnitTarget(null);
            fetchProducts();
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Hapus Produk
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus{" "}
              <span className="font-medium">{deleteTarget.name}</span>? Tindakan
              ini tidak dapat dibatalkan.
            </p>

            {deleteError && (
              <div className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>

              <button
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
