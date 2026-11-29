import mongoose, { Schema, Document } from "mongoose"

export interface ICategory extends Document {
  name: string
  image?: string
  order?: number
  createdAt: Date
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    image: { type: String, default: '' }, // small icon shown in the header Shop menu
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
)

const Category = mongoose.models.Category || mongoose.model<ICategory>("Category", CategorySchema)
export default Category