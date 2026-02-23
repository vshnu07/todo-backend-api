const express = require('express')
const path = require('path')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const format = require('date-fns/format')
const isMatch = require('date-fns/isMatch')
const cors = require('cors')

const app = express()
app.use(express.json())
app.use(cors())

// Root route
app.get("/", (req, res) => {
  res.send("Todo Backend API is running successfully 🚀");
});

let database
const initializeDBandServer = async () => {
  try {
    database = await open({
      filename: path.join(__dirname, 'todoApplication.db'),
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server is running on http://localhost:3000/')
    })
  } catch (error) {
    console.log(`Database error: ${error.message}`)
    process.exit(1)
  }
}
initializeDBandServer()

// Helper validation functions
const hasPriorityAndStatusProperties = requestQuery =>
  requestQuery.priority !== undefined && requestQuery.status !== undefined

const hasPriorityProperty = requestQuery => requestQuery.priority !== undefined
const hasStatusProperty = requestQuery => requestQuery.status !== undefined

const hasCategoryAndStatus = requestQuery =>
  requestQuery.category !== undefined && requestQuery.status !== undefined

const hasCategoryAndPriority = requestQuery =>
  requestQuery.category !== undefined && requestQuery.priority !== undefined

const hasSearchProperty = requestQuery => requestQuery.search_q !== undefined
const hasCategoryProperty = requestQuery => requestQuery.category !== undefined

const outPutResult = dbObject => ({
  id: dbObject.id,
  todo: dbObject.todo,
  priority: dbObject.priority,
  category: dbObject.category,
  status: dbObject.status,
  dueDate: dbObject.due_date,
})

// API 1: Get todos
app.get('/todos/', async (request, response) => {
  try {
    let data = null
    let getTodosQuery = ''
    const {search_q = '', priority, status, category} = request.query

    switch (true) {
      case hasPriorityAndStatusProperties(request.query):
        if (!['HIGH','MEDIUM','LOW'].includes(priority))
          return response.status(400).send('Invalid Todo Priority')
        if (!['TO DO','IN PROGRESS','DONE'].includes(status))
          return response.status(400).send('Invalid Todo Status')

        getTodosQuery = `SELECT * FROM todo WHERE status='${status}' AND priority='${priority}';`
        break

      case hasCategoryAndStatus(request.query):
        if (!['WORK','HOME','LEARNING'].includes(category))
          return response.status(400).send('Invalid Todo Category')
        if (!['TO DO','IN PROGRESS','DONE'].includes(status))
          return response.status(400).send('Invalid Todo Status')

        getTodosQuery = `SELECT * FROM todo WHERE category='${category}' AND status='${status}';`
        break

      case hasCategoryAndPriority(request.query):
        if (!['WORK','HOME','LEARNING'].includes(category))
          return response.status(400).send('Invalid Todo Category')
        if (!['HIGH','MEDIUM','LOW'].includes(priority))
          return response.status(400).send('Invalid Todo Priority')

        getTodosQuery = `SELECT * FROM todo WHERE category='${category}' AND priority='${priority}';`
        break

      case hasPriorityProperty(request.query):
        if (!['HIGH','MEDIUM','LOW'].includes(priority))
          return response.status(400).send('Invalid Todo Priority')

        getTodosQuery = `SELECT * FROM todo WHERE priority='${priority}';`
        break

      case hasStatusProperty(request.query):
        if (!['TO DO','IN PROGRESS','DONE'].includes(status))
          return response.status(400).send('Invalid Todo Status')

        getTodosQuery = `SELECT * FROM todo WHERE status='${status}';`
        break

      case hasSearchProperty(request.query):
        getTodosQuery = `SELECT * FROM todo WHERE todo LIKE '%${search_q}%';`
        break

      case hasCategoryProperty(request.query):
        if (!['WORK','HOME','LEARNING'].includes(category))
          return response.status(400).send('Invalid Todo Category')

        getTodosQuery = `SELECT * FROM todo WHERE category='${category}';`
        break

      default:
        getTodosQuery = `SELECT * FROM todo;`
    }

    data = await database.all(getTodosQuery)
    response.send(data.map(each => outPutResult(each)))
  } catch (error) {
    console.log(error)
    response.status(500).send("Internal Server Error")
  }
})

// API 2: Get todo by ID
app.get('/todos/:todoId/', async (request, response) => {
  try {
    const {todoId} = request.params
    const query = `SELECT * FROM todo WHERE id=${todoId};`
    const result = await database.get(query)
    response.send(outPutResult(result))
  } catch (error) {
    console.log(error)
    response.status(500).send("Internal Server Error")
  }
})

// API 3: Agenda by date
app.get('/agenda/', async (request, response) => {
  try {
    const {date} = request.query

    if (!isMatch(date, 'yyyy-MM-dd'))
      return response.status(400).send('Invalid Due Date')

    const newDate = format(new Date(date), 'yyyy-MM-dd')

    const query = `SELECT * FROM todo WHERE due_date='${newDate}';`
    const result = await database.all(query)

    response.send(result.map(each => outPutResult(each)))
  } catch (error) {
    console.log(error)
    response.status(500).send("Internal Server Error")
  }
})

// API 4: Add todo
app.post('/todos/', async (request, response) => {
  try {
    const {id, todo, priority, status, category, dueDate} = request.body

    if (!['HIGH','LOW','MEDIUM'].includes(priority))
      return response.status(400).send('Invalid Todo Priority')

    if (!['TO DO','IN PROGRESS','DONE'].includes(status))
      return response.status(400).send('Invalid Todo Status')

    if (!['WORK','HOME','LEARNING'].includes(category))
      return response.status(400).send('Invalid Todo Category')

    if (!isMatch(dueDate, 'yyyy-MM-dd'))
      return response.status(400).send('Invalid Due Date')

    const formattedDate = format(new Date(dueDate), 'yyyy-MM-dd')

    const query = `
      INSERT INTO todo (id, todo, category, priority, status, due_date)
      VALUES (${id}, '${todo}', '${category}', '${priority}', '${status}', '${formattedDate}');
    `

    await database.run(query)
    response.status(201).send('Todo Successfully Added')
  } catch (error) {
    console.log(error)
    response.status(500).send("Internal Server Error")
  }
})

// API 6: Delete todo
app.delete('/todos/:todoId/', async (request, response) => {
  try {
    const {todoId} = request.params
    await database.run(`DELETE FROM todo WHERE id=${todoId};`)
    response.send('Todo Deleted')
  } catch (error) {
    console.log(error)
    response.status(500).send("Internal Server Error")
  }
})

module.exports = app