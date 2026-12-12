require("dotenv").config();

const mongoose = require("mongoose");
const Agent = require("../models/Agent");

const agents = [
  { name: "Madam Steve", phone: "08063215473", isHot: true },
  { name: "Mr Paul", phone: "", isHot: false },
  { name: "Mr Clinton", phone: "07062317805", isHot: false },
  { name: "Mr Gino", phone: "08145424165", isHot: false },
  { name: "Mr Washington", phone: "08179736442", isHot: false },
  { name: "Office Head Office", phone: "", isHot: true }
];

async function seedAgents() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required to seed agents");
  await mongoose.connect(process.env.MONGO_URI);

  for (const agent of agents) {
    await Agent.updateOne(
      { name: agent.name },
      { $setOnInsert: { ...agent, isActive: true, isOnline: true, title: "Customer support" } },
      { upsert: true }
    );
  }

  console.log(`Agent seed complete (${agents.length} roster entries).`);
}

seedAgents()
  .catch((error) => {
    console.error("Agent seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
