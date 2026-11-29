import { notFound } from "next/navigation"
import mongoose from "mongoose"
import connectDB from "@/lib/db"
import Grocery from "@/models/grocery.models"
import Category from "@/models/category.model"
import EditProductForm, { type EditableProduct } from "@/components/admin/EditProductForm"

export const dynamic = "force-dynamic"

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) notFound()
  await connectDB()
  const [doc, cats] = await Promise.all([
    Grocery.findById(id).lean(),
    Category.find().sort({ order: 1, createdAt: 1 }).select("name").lean<{ name: string }[]>(),
  ])
  if (!doc) notFound()
  const product = JSON.parse(JSON.stringify(doc)) as EditableProduct
  return <EditProductForm key={id} product={product} categories={cats.map((c) => c.name)} />
}
