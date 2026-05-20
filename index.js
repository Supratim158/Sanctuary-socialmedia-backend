const express = require('express');
const app = express();
const dotenv = require('dotenv');
dotenv.config();
import { Server } from 'socket.io';
import { getRoomId } from './utils/chatHelper';
import { createMessage, getUndeliveredMessages, getUserLastSeen, markMessagesAsDelivered, markMessagesAsRead, updateMessageStatus, updateUserLastSeen } from './services/chatServices';

import Message from './models/messageModel';
import User from './models/userModel';

const mongoose = require('mongoose');
const AuthRoute = require('./routes/authRoutes');
const UserRoute = require('./routes/userRoutes');
const ChatRoute = require('./routes/chatRoutes');

mongoose.connect(process.env.MONGOURL)
.then(()=>console.log("Sanctuary DB connected"))
.catch((err)=>console.log(err));

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use("/",AuthRoute);
app.use("/api/users",UserRoute);
app.use("/api/chat",ChatRoute);

const httpServer = createServer(app);
const io = new Server(httpServer, {cors: {origin: '*'}});

const onlineUsers = new Map();

io.on('connection', (socket) => {
    console.log('New Client Connected: ', socket.id);
    let currentUserId = null;

    socket.on('register_user', ({ userId })=>{
        if( !userId ) return;

        currentUserId = userId;
        onlineUsers.set(userId, socket.id);

        console.log(`User ${userId} registered with socket ${socket.id}`);
        
        checkPendingMessages();
    });

    socket.on('join_room', async ({userId, partnerId})=>{
        if(!userId || !partnerId){
            console.log("Invalid join room request: invalid user and partner Id");
            return;
        }

        currentUserId = userId;
        onlineUsers.set(userId, socket.id);

        const roomId = getRoomId(userId, partnerId);
        socket.join(roomId);

        console.log(`User ${userId} joined Room ${roomId}`);
        
        try {
            const undeliveredMessage = await getUndeliveredMessages(userId, partnerId);
            const undeliveredCount = await markMessagesAsDelivered(userId, partnerId);

            if(undeliveredCount > 0){
                console.log(`Marked ${undeliveredCount} messages as delivered for ${userId}`);
                
                undeliveredMessage.forEach(message => {
                    io.to(roomId).emit('message_status', {
                        messageId: message.messageId,
                        status: 'delivered',
                        sender: message.sender,
                        receiver: message.receiver
                    });
                });
            }

            io.to(roomId).emit('user_status', {
                userId: userId,
                status: 'online'
            });

            if(onlineUsers.has(partnerId)){
                socket.emit('user_status', {
                userId: userId,
                status: 'online'
            });
            }
            else {
                const lastSeen = await getUserLastSeen(partnerId);
                socket.emitemit('user_status', {
                    userId: userId,
                    status: 'offline',
                    lastSeen: lastSeen || new Date().toISOString()
                });
            }
        } catch (error) {
            console.error("Error handling room join : ", error);
        }
    });

    socket.on('send_message', async (message) => {
        if(!message.sender || !message.receiver || !message.messageId || !message.message){
            console.error("Invalid Message Format: ", message);
            return;
        }

        const roomId = getRoomId(message.sender, message.receiver);
        await createMessage({
            ...message,
            status: 'sent',
            roomId: roomId
        });

        console.log(`Message in room ${roomId} from ${message.sender} to ${message.receiver} : ${message.message}`);
        
        if(onlineUsers.has(message.receiver)){
            message.status = 'delivered',
            await updateMessageStatus(message.messageId, 'delivered');
        }
        else{
            message.status = 'sent';
        }

        io.to(roomId).emit('new_message', message);

        if(onlineUsers.has(message.receiver)){
            const receiverSocketId = onlineUsers.get(message.receiver);
            const receiverSocket = io.sockets.sockets.get(receiverSocketId);
            
            if(receiverSocket && !receiverSocket.rooms.has(roomId)){
                const sender = await User.findById(message.sender).select('username');

                receiverSocket.emit('new_message_notification', {
                    senderId: message.sender,
                    senderName: message.username,
                    messageId: message.messageId,
                    message: message.message
                });
            }
        }
    });

    const typingTimeouts = new Map();

    socket.on('typing_start', ({userId, receiverId}) => {
        if (!userId || !receiverId) return;

        const roomId = getRoomId(userId, receiverId);
        const Key = `${userId}_${receiverId}`;

        if(typingTimeouts.has(Key)){
            clearTimeout(typingTimeouts.get(Key));
        }

        socket.io(roomId).emit('typing_indicator', {
            userId,
            isTyping: true
        });

        const timeout = setTimeout(() => {
            socket.io(roomId).emit('typing_indicator', {
                userId,
                isTyping: false
            });
            typingTimeouts.delete(Key);
        }, 5000);

        typingTimeouts.set(Key, timeout);
    });

    socket.on('typing_end', ({userId, receiverId}) => {
        if (!userId || !receiverId) return;

        const roomId = getRoomId(userId, receiverId);
        const Key = `${userId}_${receiverId}`;

        if(typingTimeouts.has(Key)){
            clearTimeout(typingTimeouts.get(Key));
            typingTimeouts.delete(Key);
        }

        socket.io(roomId).emit('typing_indicator', {
            userId,
            isTyping: false
        });
    });

    socket.on('message_delivered', async ({messageId, senderId, receiverId}) => {
        try {
            await updateMessageStatus(messageId, 'delivered');

            const roomId = getRoomId(senderId, receiverId);
            const statusUpdate = {
                messageId: messageId,
                status: 'delivered',
                sender: senderId,
                receiver: receiverId
            };

            io.to(roomId).emit('message_status', statusUpdate);
        } catch (error) {
            throw error;
        }
    });

    socket.on('messages_read', async ({messageIds, senderId, receiverId}) => {
        try {

            for(const messageId of messageIds){
                await updateMessageStatus(messageId, 'read');
            }

            const roomId = getRoomId(senderId, receiverId);
            
            messageIds.forEach(messageId => {
                const statusUpdate = {
                    messageId: messageId,
                    status: 'read',
                    sender: senderId,
                    receiver: receiverId
                };
                io.to(roomId).emit('message_status', statusUpdate);
            });

            
        } catch (error) {
            throw error;
        }
    });

    socket.on('mark_messages_read', async ({userId, partnerId}) => {
        try {

            var count = await markMessagesAsRead(userId, partnerId);

            if(count > 0){
                const roomId = getRoomId(senderId, receiverId);
                io.to(roomId).emit('message_status', {
                    reader: userId,
                    sender: partnerId
                });
            }


            if(onlineUsers.has(partnerId)){
                const senderSocketId = onlineUsers.get(partnerId);
                const senderSocket = io.sockets.sockets.get(senderSocketId);

                if(senderSocket && !senderSocket.rooms.has(roomId)){
                    senderSocket.emit('messages_all_read', {
                        reader: senderId,
                        sender: partnerId
                    })
                }
            }

            
        } catch (error) {
            throw error;
        }
    });

    socket.on('user_status_change', async({userId, status, lastSeen}) => {
        if(status === 'offline'){
            await updateUserLastSeen(userId, lastSeen);

            if(onlineUsers.get(userId) === socket.id){
                onlineUsers.delete(userId);
            }

            io.emit('user_status', {
                userId: userId,
                status: 'offline',
                lastSeen: lastSeen
            });
        }
        else{
            onlineUsers.set(userId, socket.id);

            io.emit('user_status', {
                userId: userId,
                status: 'online',
                lastSeen: lastSeen
            });

        }
    });

    socket.on('disconnect', async () => {
        if(currentUserId){
            if(onlineUsers.get(currentUserId) === socket.id){
                onlineUsers.delete(currentUserId);
            }

            const lastSeen = new Date().toISOString;
            await updateUserLastSeen(currentUserId, lastSeen);

            io.emit('user_status', {
                userId: currentUserId,
                status: 'offline',
                lastSeen: lastSeen
            });
        }
    });

    async function checkPendingMessages(userId) {
        try {
            const pendingMessages = await Message.find({
                receiver: userId,
                status: 'sent'
            }).populate('sender', 'username');

            if(pendingMessages.length > 0){

                const messagesBySender = {};

                pendingMessages.forEach(msg => {
                    if(!messagesBySender[msg.sender._id]){
                        messagesBySender[msg.sender._id] = [];
                    }

                    messagesBySender[msg.sender._id].push(msg);
                });

                const userSocket = io.sockets.sockets.get(onlineUsers.get(userId));

                if(userSocket){
                    Object.keys(messagesBySender).forEach(senderId => {
                        const count = messagesBySender[senderId].length;
                        const senderName = messagesBySender[senderId][0].sender.username;

                        userSocket.emit('pending_messages', {
                            senderId,
                            senderName,
                            count,
                            latestMessage: messagesBySender[senderId][0].message;
                        })
                    })
                }
            }
        } catch (error) {
            
        }
    }
});

httpServer.listen(process.env.PORT || 5000, () => console.log(`Sanctuary backend is running on port ${process.env.PORT}`))