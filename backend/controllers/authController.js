const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const stationCodes = require('../config/stationCodes.json');

const signToken = (customer) => {
  const payload = {
    id: customer._id,
    role: customer.role,
    ...(customer.assignedHubId ? { assignedHubId: customer.assignedHubId } : {}),
    ...(customer.assignedCity ? { assignedCity: customer.assignedCity } : {}),
  };

  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
};

const formatCustomer = (customer) => ({
  id: customer._id,
  name: customer.name,
  email: customer.email,
  phone: customer.phone,
  role: customer.role,
  assignedHubId: customer.assignedHubId || null,
  assignedCity: customer.assignedCity || '',
});

/**
 * POST /api/v1/auth/register
 * Always creates a user with role = 'customer'.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const customer = await Customer.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone: phone ? String(phone).trim() : '',
      role: 'customer', // Security: prevent privilege escalation during signup
    });

    const token = signToken(customer);

    return res.status(201).json({
      success: true,
      token,
      customer: formatCustomer(customer),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/agent-register
 * Registers a Hub Agent using a private server-side station code from config/stationCodes.json.
 */
const agentRegister = async (req, res, next) => {
  try {
    const { name, email, password, phone, stationCode } = req.body;

    if (!name || !email || !password || !stationCode) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and Hub Station Code are required.',
      });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedCode = String(stationCode).trim().toUpperCase();
    const matchedStation = stationCodes[normalizedCode];

    if (!matchedStation) {
      return res.status(403).json({
        success: false,
        message: 'Invalid Hub Station Code. Please verify your station code with the administrator.',
      });
    }

    const hub = await Hub.findOne({ name: matchedStation.hubName });
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: `Assigned hub "${matchedStation.hubName}" was not found in the database.`,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const agent = await Customer.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone: phone ? String(phone).trim() : '',
      role: 'agent',
      assignedHubId: hub._id,
      assignedCity: hub.city,
    });

    const token = signToken(agent);

    return res.status(201).json({
      success: true,
      token,
      customer: formatCustomer(agent),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const customer = await Customer.findOne({
      email: email.toLowerCase().trim(),
    }).select('+password');

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, customer.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(customer);

    return res.status(200).json({
      success: true,
      token,
      customer: formatCustomer(customer),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  agentRegister,
  login,
};
