import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { sendEmail } from '../utils/sendEmail.js';

const createToken = (id, secret, expiresIn) =>
  jwt.sign({ id }, secret, { expiresIn });

export const signup = async (req, res, next) => {
  try {
    const { fullName, phoneNumber, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      fullName,
      phoneNumber,
      email,
      password: hashedPassword,
    });

    await sendEmail({
      to: user.email,
       subject: '🎓 Welcome! Your success story starts now',
          text: `Hey ${user.fullName},\n\nEvery expert was once a beginner — and today, you’ve begun your journey with us! 🚀\n\nDive into courses, test your skills, and unlock achievements as you learn.\n\nWe’re excited to see what you’ll achieve!\n\nCheers,\nThe EdTech Team`,
    });

    res.status(201).json({ message: 'User created successfully' });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = createToken(user._id, process.env.JWT_SECRET, '1h');
    const refreshToken = createToken(
      user._id,
      process.env.JWT_REFRESH_SECRET,
      '7d'
    );

    res.json({
      message: 'Login successful',
      token,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    const resetToken = createToken(user._id, process.env.JWT_SECRET, '15m');
    // const resetLink = `http://localhost:${process.env.PORT}/api/auth/reset-password/${resetToken}`;
        const resetLink = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'Password Reset',
      text: `Click the following link to reset your password: ${resetLink}`,
    });

    res.json({ message: 'Password reset link sent to email' });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { newPassword } = req.body;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(decoded.id, { password: hashedPassword });

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
};
