import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../db.js'

const router = express.Router()

// Înregistrare cont nou
router.post('/inregistrare', async (req, res) => {
    try {
        const { email, parola } = req.body

        if (!email || !email.includes('@')) {
            return res.status(400).json({ eroare: 'Email invalid sau lipsă.' })
        }
        if (!parola || parola.length < 8) {
            return res.status(400).json({ eroare: 'Parola trebuie să aibă cel puțin 8 caractere.' })
        }

        const parola_hash = await bcrypt.hash(parola, 10)

        const [rezultat] = await pool.query(
            'INSERT INTO utilizatori (email, parola_hash) VALUES (?, ?)',
            [email, parola_hash]
        )

        res.status(201).json({ id: rezultat.insertId, email })
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ eroare: 'Există deja un cont cu acest email.' })
        }
        res.status(500).json({ eroare: error.message })
    }
})

// Autentificare
router.post('/autentificare', async (req, res) => {
    try {
        const { email, parola } = req.body

        const [randuri] = await pool.query(
            'SELECT * FROM utilizatori WHERE email = ?',
            [email]
        )

        const mesajEroare = 'Email sau parolă greşite.'

        if (randuri.length === 0) {
            return res.status(401).json({ eroare: mesajEroare })
        }

        const utilizator = randuri[0]
        const parolaCorecta = await bcrypt.compare(parola, utilizator.parola_hash)

        if (!parolaCorecta) {
            return res.status(401).json({ eroare: mesajEroare })
        }

        const token = jwt.sign(
            { sub: String(utilizator.id), email: utilizator.email },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        )

        res.json({ token, email: utilizator.email })
    } catch (error) {
        res.status(500).json({ eroare: error.message })
    }
})

export default router