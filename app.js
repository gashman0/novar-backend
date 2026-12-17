import express from "express";
import cors from 'cors'
import authRouter from "./routes/user/auth-routes.js";
import adminAuthRouter from "./routes/admin/admin-auth-routes.js";
import cookieParser from "cookie-parser";

const app = express();

app.use(
    cors({
        origin: [
            "http://localhost:5176",
            "http://localhost:5177",
            "https://investnovar.com",
            "https://www.investnovar.com",
            "https://admin.investnovar.com",
        ],
        credentials: true,
    }),
);

app.use(
    express.json({
        verify: (req, res, buf) => {
            console.log("Raw Body Captured");
            req.rawBody = buf;
        },
    }),
);

app.use(cookieParser());

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AvendCrest API is healthy'
  });
});

app.use('/', authRouter);
app.use('/admin', adminAuthRouter);

export default app;