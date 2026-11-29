import { Schema, model, models } from 'mongoose'

/** Key/value store for editable website sections (e.g. key "ticker"). Data is validated before saving. */
const SiteContentSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
)

const SiteContent = models.SiteContent || model('SiteContent', SiteContentSchema)
export default SiteContent
