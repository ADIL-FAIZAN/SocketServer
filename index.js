const socketIO = require("socket.io");
const http = require("http");
const express = require("express");
const cors = require("cors");
const app = express();
const server = http.createServer(app); // Es Server ko Socket.io bhi use kr sakte hai aur http bhi
const dotenv = require("dotenv");
const Message = require("../backend/models/messageSchema");
const path = require("path");



const io = socketIO(server, {
  cors: {
    origin: "*",
  },
});



dotenv.config({
 path: "./.env"
});

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
res.send("Hello world from socket server!");
});


let Users = [];

const addUser = (userId,socketId) => {
!Users.some((user) => user.userId === userId) && Users.push({ userId, socketId });
};

const removeUser = (socketId) => {

    Users = Users.filter((e) => {
    
        if (e.socketId != socketId){

            return true;

        };
    });
};


const getUser = (reciverId) => {

  const User = Users.find((e) => {
    
    if(e.userId == reciverId){

          return true;      
    };

  });

    return User;

}; 



const createMessages = ({senderId,receiverId,text,images}) => {
    
    return {
    
        senderId,
        receiverId,
        text,
        images,
        seen: false,
    
    };
};


io.on("connection", (socket) => {
    
console.log("A User Is Connected");
//take userId and socketId from server

socket.on("addUser", (userId) => {   

addUser(userId, socket.id);
io.emit("getUsers", Users);

});

// Send And Get Message
    
const messages = {};  // Object to track messages sent to each other    
    
socket.on("sendMessage", ({ senderId, receiverId, text, images }) => {
   
const message = createMessages({ senderId, receiverId, text, images });   

const User = getUser(receiverId);    
  
// Store the Messages in the Message Object
    
    if (!messages[receiverId]){
        
    messages[receiverId] = [message];
    
    }else{
    
    messages[receiverId].push(message); 
    
    };    
   
    //Send the message to the Receiver 
    io.to(User?.socketId).emit("getMessage", message);
   
 });    
    
   // Message Seen Logic
    
    socket.on("message-Seen", ({ senderId, receiverId, messageId }) => {
        
    const User = getUser(senderId); 

    // update the seen flag for the message

    if(messages[senderId]){
    
        const message = messages[senderId].find((message) => message.receiverId === receiverId && message.id === messageId);

        if(message){
            
        message.seen = true;

        //send a message seen event to the sender
        io.to(User?.socketId).emit("MessageSeen", {
        
        senderId,
        receiverId,
        messageId
            
        });
        }
    }
});    
    
    // update and get last message
    
    socket.on("updateLastMessage", ({ lastMessage, lastMessagesId }) => {
     
        io.emit("getLastMessage", {
        
            lastMessage,
            lastMessagesId

        })
    });   

// when disconnect

    socket.on("disconnect", () => {
        
        console.log("A User is disconnected.");
        removeUser(socket.id);
        io.emit("getUsers", Users);

    });


});  // Io Server Ends Here

// ✅ Backend isko call karega jab new message aaye
app.post("/api/socket/message", (req, res) => {
   const { senderId, receiverId, text, image } = req.body;
        
    const user = getUser(receiverId);
    console.log("Socket User:", user);

  const newMessage = { senderId, receiverId, text, image, seen: false };

     console.log("Incoming socket message body:", newMessage); // 👈 Add this line
    
  if (user){
    io.to(user.socketId).emit("getMessage", newMessage);
    console.log("📩 Sent message to", receiverId);
  };

  res.status(200).json({ success: true, newMessage });
});



server.listen(process.env.PORT || 4000, () => {
console.log(`Server is running on Port:${process.env.PORT || 4000}`);
});