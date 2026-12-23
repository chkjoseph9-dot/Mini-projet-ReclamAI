const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const ROLES = ['etudiant', 'admin'];
const SALT_ROUNDS = 10;

const userSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: [true, 'Le nom est obligatoire.'],
      trim: true,
      minlength: [2, 'Le nom doit contenir au moins 2 caractères.'],
      maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères.']
    },
    email: {
      type: String,
      required: [true, "L'adresse email est obligatoire."],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Veuillez fournir une adresse email valide.']
    },
    password: {
      type: String,
      required: [true, 'Le mot de passe est obligatoire.'],
      minlength: [6, 'Le mot de passe doit contenir au moins 6 caractères.'],
      select: false
    },
    role: {
      type: String,
      enum: {
        values: ROLES,
        message: `Rôle invalide. Valeurs autorisées : ${ROLES.join(', ')}.`
      },
      default: 'etudiant'
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        return ret;
      }
    }
  }
);

// Hash du mot de passe avant l'enregistrement (compatible Mongoose 9 sans callback next)
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

/**
 * Compare un mot de passe en clair avec le hash stocké en base.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);

module.exports = {
  User,
  ROLES
};
