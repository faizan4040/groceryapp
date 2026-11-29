import { Schema, model, models } from 'mongoose'

/** Single document holding the whole home-page banner (slides are validated by sanitizeBanner before saving). */
const HomeBannerSchema = new Schema(
  {
    key: { type: String, default: 'home', unique: true },
    slides: { type: Schema.Types.Mixed, default: [] },
    duration: { type: Number, default: 6.5 },
  },
  { timestamps: true },
)

const HomeBanner = models.HomeBanner || model('HomeBanner', HomeBannerSchema)
export default HomeBanner
