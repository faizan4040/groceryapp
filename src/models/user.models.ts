import mongoose from "mongoose";

interface IUser {
 _id: mongoose.Types.ObjectId
  name: string
  email: string
  password?: string
  // forgot-password: only a hash of the 6-digit code is stored
  resetCodeHash?: string | null
  resetCodeExpires?: Date | null
  resetCodeSentAt?: Date | null
  resetAttempts?: number
  mobile?: string | null     
  role?: "user" | "deliveryBoy" | "admin" | null   
  image: string,
  location?:{
    type:{
       type: StringConstructor,
       enum: string[];
       default: string;
    },
    coordinates:{
      type:NumberConstructor[];
      default:Number[];
    }
  },
    socketId: string | null 
    isOnline:Boolean
    notificationsSeenAt?: Date | null   // admin: last time the bell was opened
}

const UserSchema = new mongoose.Schema<IUser>({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    required: false,
    minlength: 6
  },
  resetCodeHash:    { type: String, default: null, select: false },
  resetCodeExpires: { type: Date, default: null, select: false },
  resetCodeSentAt:  { type: Date, default: null, select: false },
  resetAttempts:    { type: Number, default: 0, select: false },
  mobile: {
  type: String,
  required: false,  
  unique: true,
  sparse: true     
  },
  role: {
    type: String,
    enum: ["user", "deliveryBoy", "admin"],
    default: null      
  },
  image: {
    type: String,
  },
  location:{
    type:{
       type:String,
       enum:["Point"],
       default:"Point"
    },
    coordinates:{
      type:[Number],
      default:[0,0]
    }
  },
  socketId: {
     type: String,
     default:null
  },
  isOnline:{
    type:Boolean,
    default:false
  },
  notificationsSeenAt: { type: Date, default: null }

}, {timestamps: true});

UserSchema.index({location:"2dsphere"})

// In development, hot reload keeps the old compiled model (outdated schema) — rebuild it.
if (process.env.NODE_ENV !== "production" && mongoose.models.User) {
  delete (mongoose.connection.models as Record<string, unknown>).User;
  delete (mongoose.models as Record<string, unknown>).User;
}

const User = mongoose.models.User || mongoose.model("User", UserSchema);

export default User;