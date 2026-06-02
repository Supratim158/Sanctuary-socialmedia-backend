import User from '../models/userModel.js';
import CryptoJs from 'crypto-js';
import jwt from 'jsonwebtoken';
import generateOtp from '../utils/otpGenerator.js';
import sendEmail from '../utils/smtp_function.js';

const authController = {

    createUser: async (req, res) => {

    // 🔹 Validate Name
    if (!req.body.name || req.body.name.trim() === "") {
        return res.status(400).json({
            status: false,
            message: "Name is required"
        });
    }

    // 🔹 Validate Username
    if (!req.body.userName || req.body.userName.trim() === "") {
        return res.status(400).json({
            status: false,
            message: "Username is required"
        });
    }

    const emailRegex =
        /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;

    // 🔹 Validate Email
    if (!emailRegex.test(req.body.email)) {
        return res.status(400).json({
            status: false,
            message: "Invalid Email"
        });
    }

    // 🔹 Validate Password
    const minPasswordLength = 6;

    if (req.body.password.length < minPasswordLength) {
        return res.status(400).json({
            status: false,
            message:
                "Password should be atleast " +
                minPasswordLength +
                " characters"
        });
    }

    try {

        // 🔹 Check Existing User by Email
        const emailExists = await User.findOne({
            email: req.body.email
        });

        if (emailExists) {
            return res.status(400).json({
                status: false,
                message: "Email already exists"
            });
        }

        // 🔹 Check Existing User by Username
        const userNameExists = await User.findOne({
            userName: req.body.userName.trim()
        });

        if (userNameExists) {
            return res.status(400).json({
                status: false,
                message: "Username already exists"
            });
        }

        console.log("Step 1: API hit");

        // 🔹 Generate OTP
        const otp = generateOtp();

        console.log("Step 2: OTP generated:", otp);

        // 🔹 Create User
        const newUser = new User({
            name: req.body.name.trim(),
            userName: req.body.userName.trim(),
            userType: "User",
            email: req.body.email,
            password: CryptoJs.AES.encrypt(
                req.body.password,
                process.env.SECRET
            ).toString(),
            otp: otp,
        });

        // 🔹 Save User
        const savedUser = await newUser.save();

        console.log("Step 3: User saved");

        // 🔹 Send OTP Email
        console.log("Step 4: Calling sendEmail...");

        await sendEmail(savedUser.email, otp);

        console.log("Step 5: Email function executed");

        // 🔹 Generate JWT Token
        const token = jwt.sign(
            {
                id: savedUser._id,
                userType: savedUser.userType,
                email: savedUser.email,
            },
            process.env.JWT_SECRET,
            { expiresIn: "21d" }
        );

        // 🔹 Remove Sensitive Fields
        const { password, otp: userOtp, __v, ...others } =
            savedUser._doc;

        // 🔹 Final Response
        return res.status(201).json({
            status: true,
            message: "User Created Successfully",
            userId: savedUser._id,
            token,
            ...others
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            status: false,
            message: error.message
        });
    }
},


    loginUser : async(req, res) => {
        const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;

        if(!emailRegex.test(req.body.email)){
            return res.status(400).json({status: false, message:"Invalid Email"});
        }

        const minPasswordLength = 6;

        if(req.body.password.length < minPasswordLength){
            return res.status(400).json({status: false, message:"Password should be atleast "+minPasswordLength+"  characters"});
        }

        try {
            const user = await User.findOne({email: req.body.email});

            if(!user){
                return res.status(400).json({status: false, message:"User not found"});
            }

            const decryptedPassword = CryptoJs.AES.decrypt(user.password, process.env.SECRET);
            const depassword = decryptedPassword.toString(CryptoJs.enc.Utf8);

            if(depassword !==req.body.password){
                return res.status(400).json({status: false, message:"Wrong Password"});
            }

            const token = jwt.sign(
    {
        id: user._id,
        userType: user.userType,
        email: user.email,
    },
    process.env.JWT_SECRET,
    { expiresIn: "21d" }
);

const { password, __v, otp, ...others } = user._doc;

res.status(200).json({
    status: true,
    userId: user._id,
    token,
    ...others
});
        
        } catch (error) {
            return res.status(500).json({status: false, message:error.message});
        }
    },

    changePassword: async (req, res) => {
    try {
        const userId = req.user.id; // from JWT middleware
        const { currentPassword, newPassword } = req.body;

        // 🔹 Validate input
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                status: false,
                message: "All fields are required"
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                status: false,
                message: "New password must be at least 6 characters"
            });
        }

        // 🔹 Find user
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found"
            });
        }

        // 🔹 Decrypt old password
        const decryptedPassword = CryptoJs.AES.decrypt(
            user.password,
            process.env.SECRET
        );

        const oldPassword = decryptedPassword.toString(CryptoJs.enc.Utf8);

        // 🔹 Compare passwords
        if (oldPassword !== currentPassword) {
            return res.status(400).json({
                status: false,
                message: "Current password is incorrect"
            });
        }

        // 🔹 Encrypt new password
        const encryptedNewPassword = CryptoJs.AES.encrypt(
            newPassword,
            process.env.SECRET
        ).toString();

        // 🔹 Update password
        user.password = encryptedNewPassword;
        await user.save();

        return res.status(200).json({
            status: true,
            message: "Password updated successfully"
        });

    } catch (error) {
        return res.status(500).json({
            status: false,
            message: error.message
        });
    }
}
}

export default authController;