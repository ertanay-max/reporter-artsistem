/**
 * API Validation Middleware
 * Turkish Business Reporter System
 */

import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult, ValidationChain } from 'express-validator';
import Joi from 'joi';
import { createValidationError, createError } from './errorHandler';
import logger from '../config/logger';

// Custom validator for Turkish specific data
export class TurkishValidators {
  /**
   * Validate Turkish Tax Number (VKN/TCKN)
   */
  static turkishTaxNumber = (value: string): boolean => {
    if (!value || typeof value !== 'string') return false;
    
    const cleanNumber = value.replace(/\D/g, '');
    
    if (cleanNumber.length === 10) {
      return TurkishValidators.validateVKN(cleanNumber);
    } else if (cleanNumber.length === 11) {
      return TurkishValidators.validateTCKN(cleanNumber);
    }
    
    return false;
  };

  /**
   * Validate VKN (10 digits)
   */
  private static validateVKN(vkn: string): boolean {
    if (vkn.length !== 10) return false;

    let total = 0;
    for (let i = 0; i < 9; i++) {
      const digit = parseInt(vkn[i]);
      const weight = (9 - i) + 1;
      total += digit * weight;
    }

    const checkDigit = total % 11;
    const lastDigit = parseInt(vkn[9]);

    if (checkDigit < 2) {
      return checkDigit === lastDigit;
    } else {
      return (11 - checkDigit) === lastDigit;
    }
  }

  /**
   * Validate TCKN (11 digits)
   */
  private static validateTCKN(tckn: string): boolean {
    if (tckn.length !== 11) return false;
    if (tckn[0] === '0') return false;

    const digits = tckn.split('').map(Number);
    
    const oddSum = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];
    const evenSum = digits[1] + digits[3] + digits[5] + digits[7];
    const tenthDigit = ((oddSum * 7) - evenSum) % 10;
    
    if (tenthDigit !== digits[9]) return false;
    
    const sumFirst10 = digits.slice(0, 10).reduce((sum, digit) => sum + digit, 0);
    const eleventhDigit = sumFirst10 % 10;
    
    return eleventhDigit === digits[10];
  }

  /**
   * Validate Turkish IBAN
   */
  static turkishIBAN = (value: string): boolean => {
    if (!value || typeof value !== 'string') return false;
    
    const cleanIBAN = value.replace(/\s/g, '').toUpperCase();
    return cleanIBAN.startsWith('TR') && cleanIBAN.length === 26;
  };

  /**
   * Validate Turkish postal code
   */
  static turkishPostalCode = (value: string): boolean => {
    if (!value || typeof value !== 'string') return false;
    
    const cleanCode = value.replace(/\D/g, '');
    return cleanCode.length === 5 && parseInt(cleanCode) >= 1000 && parseInt(cleanCode) <= 81999;
  };

  /**
   * Validate Turkish phone number
   */
  static turkishPhoneNumber = (value: string): boolean => {
    if (!value || typeof value !== 'string') return false;
    
    const cleanPhone = value.replace(/\D/g, '');
    
    // Turkish mobile: starts with 5, 10 digits total
    // Turkish landline: area code + 7 digits
    return (cleanPhone.length === 10 && cleanPhone.startsWith('5')) ||
           (cleanPhone.length === 10 && !cleanPhone.startsWith('5')) ||
           (cleanPhone.length === 13 && cleanPhone.startsWith('90'));
  };
}

// Express validator chains for common Turkish business validations
export const turkishTaxNumberValidation = body('taxNumber')
  .custom((value) => {
    if (!TurkishValidators.turkishTaxNumber(value)) {
      throw new Error('Invalid Turkish tax number (VKN/TCKN)');
    }
    return true;
  });

export const turkishIBANValidation = body('iban')
  .custom((value) => {
    if (!TurkishValidators.turkishIBAN(value)) {
      throw new Error('Invalid Turkish IBAN');
    }
    return true;
  });

export const turkishPostalCodeValidation = body('postalCode')
  .custom((value) => {
    if (!TurkishValidators.turkishPostalCode(value)) {
      throw new Error('Invalid Turkish postal code');
    }
    return true;
  });

export const turkishPhoneValidation = body('phone')
  .custom((value) => {
    if (!TurkishValidators.turkishPhoneNumber(value)) {
      throw new Error('Invalid Turkish phone number');
    }
    return true;
  });

// Common validation chains
export const commonValidations = {
  // Pagination
  pagination: [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('sortBy').optional().isString().withMessage('Sort field must be a string'),
    query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc')
  ],

  // Date ranges
  dateRange: [
    query('startDate').optional().isISO8601().withMessage('Start date must be in ISO format'),
    query('endDate').optional().isISO8601().withMessage('End date must be in ISO format')
  ],

  // Currency validation
  currency: [
    body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters'),
    body('amount').isNumeric().withMessage('Amount must be a number')
  ],

  // ID validation
  mongoId: param('id').isMongoId().withMessage('Invalid ID format'),
  uuid: param('id').isUUID().withMessage('Invalid UUID format'),

  // Email validation
  email: body('email').isEmail().normalizeEmail().withMessage('Invalid email format'),

  // Password validation
  password: body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and number'),

  // Turkish city validation
  turkishCity: body('city')
    .isIn([
      'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Adana', 'Konya', 'Gaziantep',
      'Mersin', 'Diyarbakır', 'Kayseri', 'Eskişehir', 'Urfa', 'Malatya', 'Erzurum',
      'Van', 'Batman', 'Elazığ', 'Iğdır', 'Karabük', 'Yalova', 'Düzce', 'Osmaniye',
      'Çankırı', 'Kırıkkale', 'Aksaray', 'Bayburt', 'Karaman', 'Kırşehir', 'Kocaeli',
      'Amasya', 'Artvin', 'Bilecik', 'Bolu', 'Çorum', 'Denizli', 'Edirne', 'Giresun',
      'Gümüşhane', 'Hatay', 'Isparta', 'Karabük', 'Kastamonu', 'Kütahya', 'Manisa',
      'Muğla', 'Nevşehir', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Sinop', 'Sivas',
      'Tekirdağ', 'Tokat', 'Trabzon', 'Uşak', 'Yozgat', 'Zonguldak', 'Afyon', 'Ağrı',
      'Aydın', 'Balıkesir', 'Bitlis', 'Burdur', 'Çanakkale', 'Hakkari', 'Kars',
      'Kilis', 'Mardin', 'Muş', 'Niğde', 'Siirt', 'Şırnak', 'Tunceli'
    ]).withMessage('Invalid Turkish city')
};

// Joi schemas for complex validations
export const joiSchemas = {
  // Turkish business entity
  turkishBusinessEntity: Joi.object({
    name: Joi.string().required().min(2).max(200),
    taxNumber: Joi.string().required().custom((value, helpers) => {
      if (!TurkishValidators.turkishTaxNumber(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    }, 'Turkish tax number validation'),
    address: Joi.string().required().min(10).max(500),
    city: Joi.string().required(),
    postalCode: Joi.string().required().custom((value, helpers) => {
      if (!TurkishValidators.turkishPostalCode(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    }, 'Turkish postal code validation'),
    phone: Joi.string().optional().custom((value, helpers) => {
      if (value && !TurkishValidators.turkishPhoneNumber(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    }, 'Turkish phone validation'),
    email: Joi.string().email().optional(),
    iban: Joi.string().optional().custom((value, helpers) => {
      if (value && !TurkishValidators.turkishIBAN(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    }, 'Turkish IBAN validation')
  }),

  // Invoice item
  invoiceItem: Joi.object({
    description: Joi.string().required().min(1).max(500),
    quantity: Joi.number().positive().required(),
    unitPrice: Joi.number().positive().required(),
    kdvRate: Joi.number().valid(1, 8, 18, 20).required(),
    discount: Joi.number().min(0).max(100).optional()
  }),

  // Financial report filters
  financialReportFilters: Joi.object({
    startDate: Joi.date().iso().required(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
    currency: Joi.string().length(3).default('TRY'),
    includeKDV: Joi.boolean().default(true),
    groupBy: Joi.string().valid('day', 'week', 'month', 'quarter', 'year').default('month'),
    categories: Joi.array().items(Joi.string()).optional(),
    suppliers: Joi.array().items(Joi.string()).optional(),
    customers: Joi.array().items(Joi.string()).optional()
  })
};

// Joi validation middleware factory
export const validateJoi = (schema: Joi.Schema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });

    if (error) {
      const validationErrors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));

      logger.warn('Joi validation failed', { 
        path: req.path, 
        method: req.method, 
        errors: validationErrors 
      });

      return next(createValidationError('request_body', 'Request validation failed', validationErrors));
    }

    // Replace req.body with validated and transformed data
    req.body = value;
    next();
  };
};

// Express validator result handler
export const handleValidationResults = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const validationErrors = errors.array().map(error => ({
      field: error.param || 'unknown',
      message: error.msg,
      value: error.value,
      location: error.location
    }));

    logger.warn('Express validation failed', { 
      path: req.path, 
      method: req.method, 
      errors: validationErrors 
    });

    return next(createValidationError('request_validation', 'Request validation failed', validationErrors));
  }

  next();
};

// Sanitization middleware
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {
  // Sanitize string inputs
  const sanitizeObject = (obj: any): any => {
    if (typeof obj === 'string') {
      return obj.trim().replace(/[<>]/g, ''); // Basic XSS prevention
    } else if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    } else if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeObject(value);
      }
      return sanitized;
    }
    return obj;
  };

  if (req.body) {
    req.body = sanitizeObject(req.body);
  }

  if (req.query) {
    req.query = sanitizeObject(req.query);
  }

  next();
};

// Content type validation
export const validateContentType = (allowedTypes: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentType = req.get('Content-Type');
    
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      if (!contentType || !allowedTypes.some(type => contentType.includes(type))) {
        return next(createError(
          `Invalid content type. Allowed types: ${allowedTypes.join(', ')}`,
          400,
          'INVALID_CONTENT_TYPE'
        ));
      }
    }
    
    next();
  };
};

// Request size validation
export const validateRequestSize = (maxSizeBytes: number) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentLength = req.get('Content-Length');
    
    if (contentLength && parseInt(contentLength) > maxSizeBytes) {
      return next(createError(
        `Request too large. Maximum size: ${maxSizeBytes} bytes`,
        413,
        'REQUEST_TOO_LARGE'
      ));
    }
    
    next();
  };
};

// File upload validation
export const validateFileUpload = (allowedTypes: string[], maxSize: number) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.file && !req.files) {
      return next();
    }

    const files = req.files ? (Array.isArray(req.files) ? req.files : [req.file]) : [req.file];
    
    for (const file of files) {
      if (!file) continue;
      
      // Check file type
      if (!allowedTypes.includes(file.mimetype)) {
        return next(createError(
          `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`,
          400,
          'INVALID_FILE_TYPE'
        ));
      }
      
      // Check file size
      if (file.size > maxSize) {
        return next(createError(
          `File too large. Maximum size: ${maxSize} bytes`,
          400,
          'FILE_TOO_LARGE'
        ));
      }
    }
    
    next();
  };
};

export default {
  TurkishValidators,
  commonValidations,
  joiSchemas,
  validateJoi,
  handleValidationResults,
  sanitizeInput,
  validateContentType,
  validateRequestSize,
  validateFileUpload,
  turkishTaxNumberValidation,
  turkishIBANValidation,
  turkishPostalCodeValidation,
  turkishPhoneValidation
};