import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
        username: {
            type: String,
            unique: true,
            trim: true,
            lowercase: true,
            sparse: true,
        },
        hashedPassword: {
            type: String,
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },
        passwordResetToken: {
            type: String,
        },
        passwordResetExpires: {
            type: Date,
        }
    },
    {
        timestamps: true,
    }
);
const User = mongoose.model("User", userSchema);
export default User;
