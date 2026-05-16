const express = require('express');
const app = express();
const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const AuthRoute = require('./routes/authRoutes');
const UserRoute = require('./routes/userRoutes');

mongoose.connect(process.env.MONGOURL)
.then(()=>console.log("Sanctuary DB connected"))
.catch((err)=>console.log(err));

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use("/",AuthRoute);
app.use("/api/users",UserRoute);

app.listen(process.env.PORT || 5000, () => console.log(`Sanctuary backend is running on port ${process.env.PORT}`))