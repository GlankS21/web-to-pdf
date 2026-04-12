import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Resend } from 'resend';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import Session from '../models/Session.js';

const ACCESS_TOKEN_TTL = '30m';
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000;

function isProd() {return process.env.NODE_ENV === 'production';}

let _googleClient = null;
function getGoogleClient() {
  if (!_googleClient) _googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  return _googleClient;
}

function setCookieRefresh(res, refreshToken) {
  const prod = isProd();
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    maxAge: REFRESH_TOKEN_TTL,
  });
}

function createAccessToken(userId) {
  return jwt.sign({ userId }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
}

export const signUp = async (req, res) => {
  try {
    const { username, password, email } = req.body;
    if (!username || !password || !email) {
      return res.status(400).json({ message: 'Username, password, and email are required' });
    }

    const duplicate = await User.findOne({ username });
    if (duplicate) return res.status(409).json({ message: 'Username already taken' });

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({ username, hashedPassword, email });

    return res.sendStatus(204);
  } catch (error) {
    console.error('Error signUp', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const signIn = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    const user = await User.findOne({ username });
    if (!user || !user.hashedPassword) return res.status(401).json({ message: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.hashedPassword);
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

    const accessToken = createAccessToken(user._id);
    const refreshToken = crypto.randomBytes(64).toString('hex');

    await Session.create({
      userId: user._id,
      refreshToken,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
    });

    setCookieRefresh(res, refreshToken);
    return res.status(200).json({ message: 'Logged in successfully', accessToken });
  } catch (error) {
    console.error('Error signIn', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const signOut = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      await Session.deleteOne({ refreshToken: token });
      const prod = isProd();
      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: prod,
        sameSite: prod ? 'none' : 'lax',
      });
    }
    return res.sendStatus(204);
  } catch (error) {
    console.error('Error signOut', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ message: 'No refresh token' });

    const session = await Session.findOne({ refreshToken: token });
    if (!session) return res.status(403).json({ message: 'Invalid or expired token' });
    if (session.expiresAt < new Date()) return res.status(403).json({ message: 'Token expired' });

    const accessToken = createAccessToken(session.userId);
    return res.status(200).json({ accessToken });
  } catch (error) {
    console.error('Error refreshToken', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const googleSignIn = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ message: 'Missing Google credential' });

    const ticket = await getGoogleClient().verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { sub: googleId, email } = ticket.getPayload();

    let user = await User.findOne({ googleId });

    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        user.googleId = googleId;
        await user.save();
      } else {
        const baseUsername = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        let username = baseUsername;
        let counter = 1;
        while (await User.findOne({ username })) {
          username = `${baseUsername}${counter++}`;
        }
        user = await User.create({
          googleId,
          email,
          username,
        });
      }
    }

    const accessToken = createAccessToken(user._id);
    const refreshToken = crypto.randomBytes(64).toString('hex');

    await Session.create({
      userId: user._id,
      refreshToken,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
    });

    setCookieRefresh(res, refreshToken);
    return res.status(200).json({ message: 'Logged in successfully', accessToken });
  } catch (error) {
    console.error('Error googleSignIn', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({ message: 'If this email exists, a reset link has been sent' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const clientUrl = isProd() ? process.env.CLIENT_URL : 'http://localhost:5173';
    const resetLink = `${clientUrl}/reset-password?token=${rawToken}`;

    if (!process.env.RESEND_API_KEY) {
      console.error('RESEND_API_KEY not configured');
      return res.status(500).json({ message: 'Email service not configured' });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    try {
      await resend.emails.send({
        from: 'noreply@resend.dev',
        to: email,
        subject: 'Reset password Convert Webpage',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto">
            <h2>Reset password</h2>
            <p>You have requested a password reset. Click the button below to continue.</p>
            <p>The link is valid in <strong>15 minute</strong>.</p>
            <a href="${resetLink}" style="display:inline-block;padding:12px 24px;background:#000;color:#fff;border-radius:6px;text-decoration:none;margin:16px 0">
              Reset password
            </a>
            <p>If you haven't requested this, please disregard this email.</p>
          </div>
        `,
      });
    } catch (mailError) {
      console.error('Email send error:', mailError.message);
      throw mailError;
    }

    return res.status(200).json({ message: 'If this email exists, a reset link has been sent' });
  } catch (error) {
    console.error('Error forgotPassword:', error.message || error);
    return res.status(500).json({ message: 'Failed to send email. Please try again later.' });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = req.user;
    return res.status(200).json({ user });
  } catch (error) {
    console.error("error getMe", error);
    res.status(500).json({ message: "error" });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ message: 'Token and password are required' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) return res.status(400).json({ message: 'Invalid or expired reset token' });

    user.hashedPassword = await bcrypt.hash(password, 10);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    await Session.deleteMany({ userId: user._id });

    return res.status(200).json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('Error resetPassword', error);
    return res.status(500).json({ message: 'Server error' });
  }
};
