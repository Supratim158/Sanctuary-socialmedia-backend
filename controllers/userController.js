import User from '../models/userModel.js';
import jwt from 'jsonwebtoken';

const userController = {
    getUser: async (req, res) => {
        try {
            const user = await User.findById(req.user.id);

            const { password, __v, createdAt, ...userData} = user._doc;

            res.status(200).json(userData);
        } catch (error) {
            res.status(500).json({status: false, message: error.message});
        }
    },

    verifyAccount: async (req, res) => {
        const userOtp = req.params.otp;

        try {
            const user = await User.findById(req.user.id);

            if(!user){
                return res.status(400).json({status: false, message: "User not found !!"});
            }

            if(userOtp === user.otp){
                user.verification = true;
                user.otp = "none";

                await user.save();

                const userToken = jwt.sign({
                                id: user._id,
                                userType: user.userType,
                                email: user.email,
                            },
                            process.env.JWT_SECRET, {expiresIn: "21d"});

                const {password,  __v, otp, createdAt, ...others} = user._doc;

                res.status(200).json({...others, userToken});
            }
            else{
                res.status(400).json({status: false, message: "Otp verification failed"});
            }
        } catch (error) {
            return res.status(500).json({status: false, message: error.message});
        }
    },

    deleteUser: async (req, res) => {
        try {
            await User.findByIdAndDelete(req.user.id);

            res.status(200).json({status: true, message: "User successfully deleted"});
        } catch (error) {
            res.status(500).json({status: false, message: error.message});
        }
    },

    getAllUsers: async (req, res) => {
    try {

        const { userType, verification } = req.query;

        let query = {};

        if (userType) query.userType = userType;
        if (verification) query.verification = verification;

        const users = await User.find(query).select('-password -__v');

        res.status(200).json(users);

    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
    }
    },

    updateProfile: async (req, res) => {
    try {
        const { name, userName, email, profile, bio, role } = req.body;

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found"
            });
        }

        // ✅ Name update
        if (name !== undefined) {
            if (name.trim() === "") {
                return res.status(400).json({
                    status: false,
                    message: "Name cannot be empty"
                });
            }
            user.name = name.trim();
        }

        // ✅ Username update + duplicate check
        if (userName) {
            const userNameTrimmed = userName.trim();
            if (userNameTrimmed === "") {
                return res.status(400).json({
                    status: false,
                    message: "Username cannot be empty"
                });
            }

            const existingUserName = await User.findOne({ userName: userNameTrimmed });
            if (
                existingUserName &&
                existingUserName._id.toString() !== req.user.id
            ) {
                return res.status(400).json({
                    status: false,
                    message: "Username already in use"
                });
            }
            user.userName = userNameTrimmed;
        }

        // ✅ Role update
        if (role) {
            user.role = role.trim();
        }

        // ✅ Bio update
        if (bio) {
            user.bio = bio.trim();
        }

        // ✅ Email validation + duplicate check
        if (email) {
            const emailTrimmed = email.trim().toLowerCase();

            const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;

            if (!emailRegex.test(emailTrimmed)) {
                return res.status(400).json({
                    status: false,
                    message: "Invalid Email"
                });
            }

            const existingUser = await User.findOne({ email: emailTrimmed });

            if (
                existingUser &&
                existingUser._id.toString() !== req.user.id
            ) {
                return res.status(400).json({
                    status: false,
                    message: "Email already in use"
                });
            }

            user.email = emailTrimmed;
        }

        // ✅ Profile image update
        if (profile) {
            user.profile = profile;
        }

        const updatedUser = await user.save();

        const { password, __v, otp, createdAt, ...userData } =
            updatedUser._doc;

        res.status(200).json({
            status: true,
            message: "Profile updated successfully",
            user: userData
        });

    } catch (error) {
        res.status(500).json({
            status: false,
            message: error.message
        });
    }
},

    updatePublicKey: async (req, res) => {
        try {
            const { publicKey } = req.body;

            if (!publicKey) {
                return res.status(400).json({ status: false, message: "Public key is required" });
            }

            const user = await User.findByIdAndUpdate(
                req.user.id,
                { publicKey: publicKey },
                { new: true }
            );

            if (!user) {
                return res.status(404).json({ status: false, message: "User not found" });
            }

            res.status(200).json({ status: true, message: "Public key updated successfully" });
        } catch (error) {
            res.status(500).json({ status: false, message: error.message });
        }
    },

    getPublicKey: async (req, res) => {
        try {
            const { userId } = req.params;

            const user = await User.findById(userId).select('publicKey userName');

            if (!user) {
                return res.status(404).json({ status: false, message: "User not found" });
            }

            res.status(200).json({
                userId: user._id,
                userName: user.userName,
                publicKey: user.publicKey
            });
        } catch (error) {
            res.status(500).json({ status: false, message: error.message });
        }
    },

    followUser: async (req, res) => {
        try {

            const userId = req.user.id; // logged in user
            const targetUserId = req.params.id;

            if (userId === targetUserId) {
                return res.status(400).json({
                    status: false,
                    message: "You cannot follow yourself"
                });
            }

            const targetUser = await User.findById(targetUserId);

            if (!targetUser) {
                return res.status(404).json({
                    status: false,
                    message: "User not found"
                });
            }

            // Check if already following
            const user = await User.findById(userId);
            if (user.following.includes(targetUserId)) {
                return res.status(400).json({
                    status: false,
                    message: "Already following this user"
                });
            }

            // Use atomic operations to avoid full document validation
            await User.findByIdAndUpdate(userId, {
                $addToSet: { following: targetUserId }
            });

            await User.findByIdAndUpdate(targetUserId, {
                $addToSet: { followers: userId }
            });

            res.status(200).json({
                status: true,
                message: "User followed successfully"
            });

        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },

    unfollowUser: async (req, res) => {
        try {

            const userId = req.user.id;
            const targetUserId = req.params.id;

            const targetUser = await User.findById(targetUserId);

            if (!targetUser) {
                return res.status(404).json({
                    status: false,
                    message: "User not found"
                });
            }

            // Use atomic operations to avoid full document validation
            await User.findByIdAndUpdate(userId, {
                $pull: { following: targetUserId }
            });

            await User.findByIdAndUpdate(targetUserId, {
                $pull: { followers: userId }
            });

            res.status(200).json({
                status: true,
                message: "User unfollowed successfully"
            });

        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },

    getFollowers: async (req, res) => {
        try {

            const user = await User.findById(req.params.id)
                .populate("followers", "userName profile bio role");

            if (!user) {
                return res.status(404).json({
                    status: false,
                    message: "User not found"
                });
            }

            res.status(200).json({
                status: true,
                totalFollowers: user.followers.length,
                followers: user.followers
            });

        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },

    getFollowing: async (req, res) => {
        try {

            const user = await User.findById(req.params.id)
                .populate("following", "userName profile bio role");

            if (!user) {
                return res.status(404).json({
                    status: false,
                    message: "User not found"
                });
            }

            res.status(200).json({
                status: true,
                totalFollowing: user.following.length,
                following: user.following
            });

        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },

    checkFollowStatus: async (req, res) => {
        try {

            const currentUserId = req.user.id;
            const targetUserId = req.params.id;

            const currentUser = await User.findById(currentUserId);

            const isFollowing = currentUser.following.includes(targetUserId);

            res.status(200).json({
                status: true,
                isFollowing
            });

        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },

    checkUserName: async (req, res) => {
        try {
            const userName = req.params.username || req.query.username;

            if (!userName) {
                return res.status(400).json({
                    status: false,
                    message: "Username is required"
                });
            }

            const userNameTrimmed = userName.trim();
            if (userNameTrimmed === "") {
                return res.status(400).json({
                    status: false,
                    message: "Username cannot be empty"
                });
            }

            const existingUser = await User.findOne({ userName: userNameTrimmed });

            if (existingUser) {
                return res.status(200).json({
                    status: true,
                    isAvailable: false,
                    message: "Username is already taken"
                });
            }

            return res.status(200).json({
                status: true,
                isAvailable: true,
                message: "Username is available"
            });
        } catch (error) {
            res.status(500).json({
                status: false,
                message: error.message
            });
        }
    },
}

export default userController;