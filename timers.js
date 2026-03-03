require("dotenv").config();

const express = require("express");
const pick = require("lodash/pick");
const { nanoid } = require("nanoid");
// let activeUserName = require("./index")

const { MongoClient } = require("mongodb");

const clientPromise = MongoClient.connect(process.env.DB_URI);

const router = express.Router();

router.use(async (req, res, next) => {
  try {
    const client = await clientPromise;
    req.db = client.db("timers");
    next();
  } catch (err) {
    next(err);
  }
});

// !!! Добавить фильтрацию по имени пользователя!!!

// Обработка запросов таймеров: активны, не активные, все
router.get("/", async (req, res) => {
  try {
    let currentTime = Date.now();
    const result = await req.db.collection("timers").find(req.query).toArray();
    // обновление таймера
    if (req.query.isActive == "true") {
      await req.db.collection("timers").updateMany({ isActive: "true" }, [
        { $set: { progress: { $subtract: [currentTime, "$start"] } } }, // установить значение строки progress как разность currentTime и значения строки start
      ]);
      // console.log(activeUserName)
    }
    res.json(result);
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// возвращаем таймер с определенным id
router.get("/:id", async (req, res) => {
  const id = req.params.id;
  try {
    const timer = await req.db.collection("timers").findOne({ id: id });
    if (timer) {
      res.json(timer);
    } else {
      res.status(404).send(`Unknown timer with id: ${id}`);
    }
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Создание новых таймеров
router.post("/", async (req, res) => {
  try {
    const id = nanoid();
    const timerName = pick(req.body, "description");
    const initialTime = Date.now();
    let newTimer = {
      start: initialTime,
      description: timerName.description,
      progress: 1000,
      isActive: "true",
      id: id,
      // username: activeUserName,
    };

    const { insertedId } = await req.db.collection("timers").insertOne(newTimer);

    // console.log(activeUserName)

    res.header("Location", `${req.protocol};//${req.hostname}/api/timers/${insertedId}`).status(201).send(timerName);
  } catch (err) {
    res.status(400).send(err.message);
  }
});

//Остановка таймера
router.post(`/:id/stop`, async (req, res) => {
  const id = req.params.id;
  const stopTime = Date.now();
  let newData = {
    end: stopTime,
    duration: 50000,
    //  - timer.start
    isActive: "false",
  };
  try {
    const { modifiedCount } = await req.db.collection("timers").updateOne({ id: id }, { $set: newData });

    if (modifiedCount === 0) {
      res.status(404).send(`Unknown timer with id: ${id}`);
    } else {
      res.sendStatus(204);
    }
  } catch (err) {
    res.status(400).send(err.message);
  }
});

module.exports = router;
