import Post from "../models/postModel.js";

export const createPost = async (req, res) => {
    try {

        const {
            caption,
            media,
            music,
            taggedUsers
        } = req.body;

        const createdBy = req.user.id;

        const newPost = new Post({
            caption,
            media,
            music,
            taggedUsers,
            createdBy,
        });

        await newPost.save();

        const populatedPost = await Post.findById(newPost._id)
            .populate("createdBy", "userName profile")
            .populate("taggedUsers", "userName profile");

        res.status(201).json({
            success: true,
            post: populatedPost,
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message,
        });

    }
};

export const getPosts = async (req, res) => {

    try {

        const posts = await Post.find()
            .populate("createdBy", "userName profile")
            .populate("taggedUsers", "userName profile")
            .sort({ createdAt: -1 });

        res.status(200).json({posts: posts});

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }
};

export const getUserPosts = async (req, res) => {

    try {

        const { userId } = req.params;

        const posts = await Post.find({ createdBy: userId })
            .populate("createdBy", "userName profile")
            .populate("taggedUsers", "userName profile")
            .sort({ createdAt: -1 });

        res.status(200).json({ posts: posts });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }
};