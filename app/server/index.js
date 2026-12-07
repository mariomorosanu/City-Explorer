import express from 'express'
import cors from 'cors'
import { pool } from './db.js'
import statistici from './rute/statistici.js'
import auth from './rute/auth.js'
import { cereToken } from './autentificare.js'

const app = express()

// 1. Middleware-uri globale (TREBUIE puse înainte de rute!)
app.use(cors())
app.use(express.json())

app.use((req, res, next) => {
  console.log(req.method, req.originalUrl)
  next()
})

// 2. Rutele de autentificare
app.use('/api/auth', auth)

// 3. Rutele pentru destinații (GET este public, POST și PATCH sunt protejate)
app.get('/api/destinatii', async (req, res) => {
  const [randuri] = await pool.query(
    'SELECT id, oras, tara, zile, vizitat FROM destinatii ORDER BY id',
  )

  res.json(randuri.map((d) => ({ ...d, id: String(d.id), vizitat: Boolean(d.vizitat) })))
})

app.post('/api/destinatii', cereToken, async (req, res) => {
  const { oras, tara, zile } = req.body

  if (
    typeof oras !== 'string' || oras.trim() === '' ||
    typeof tara !== 'string' || tara.trim() === '' ||
    !Number.isInteger(zile) || zile < 1 || zile > 30
  ) {
    return res.status(400).json({ eroare: 'Date invalide.' })
  }

  const [rezultat] = await pool.query(
    'INSERT INTO destinatii (oras, tara, zile, vizitat) VALUES (?, ?, ?, ?)',
    [oras.trim(), tara.trim(), zile, false],
  )

  res.status(201).json({
    id: String(rezultat.insertId),
    oras: oras.trim(),
    tara: tara.trim(),
    zile,
    vizitat: false,
  })
})

app.patch('/api/destinatii/:id', cereToken, async (req, res) => {
  const id = Number(req.params.id)
  const { vizitat } = req.body

  if (!Number.isInteger(id) || typeof vizitat !== 'boolean') {
    return res.status(400).json({ eroare: 'Date invalide.' })
  }

  const [rezultat] = await pool.query(
    'UPDATE destinatii SET vizitat = ? WHERE id = ?',
    [vizitat, id],
  )

  if (rezultat.affectedRows === 0) {
    return res.status(404).json({ eroare: 'Destinația nu există.' })
  }

  const [randuri] = await pool.query(
    'SELECT id, oras, tara, zile, vizitat FROM destinatii WHERE id = ?',
    [id],
  )

  const d = randuri[0]
  res.json({ ...d, id: String(d.id), vizitat: Boolean(d.vizitat) })
})

// 4. Noua rută DELETE protejată prin cereToken
app.delete('/api/destinatii/:id', cereToken, async (req, res) => {
  try {
    const id = Number(req.params.id)
    const [rezultat] = await pool.query(
      'DELETE FROM destinatii WHERE id = ?',
      [id]
    )

    if (rezultat.affectedRows === 0) {
      return res.status(404).json({ eroare: 'Destinația nu există.' })
    }

    res.status(204).end()
  } catch (error) {
    res.status(500).json({ eroare: error.message })
  }
})

app.all('/api/ecou/:id', (req, res) => {
  res.json({ params: req.params, query: req.query, body: req.body })
})

app.use('/api/statistici', statistici)

app.listen(process.env.PORT || 3000, () => {
  console.log(`API pornit pe http://localhost:${process.env.PORT || 3000}`)
})