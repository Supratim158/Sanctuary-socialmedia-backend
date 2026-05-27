import mongoose from "mongoose";

const postSchema = new mongoose.Schema({

    caption: {
        type: String,
        trim: true,
        maxlength: 2200,
    },

    media: [
        {
            url: {
                type: String,
                required: true,
            },

            type: {
                type: String,
                enum: ["image", "video"],
                required: true,
            },

            thumbnail: {
                type: String,
            },

            duration: {
                type: Number,
            }
        }
    ],

    music: {
        title: String,
        artist: String,
        audioUrl: String,
    },

    taggedUsers: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        }
    ],

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true,
    },

    likes: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        }
    ],

    comments: [
        {
            user: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user",
            },

            text: String,

            createdAt: {
                type: Date,
                default: Date.now,
            }
        }
    ],

    createdAt: {
        type: Date,
        default: Date.now,
    }

});

export default mongoose.model("Post", postSchema);