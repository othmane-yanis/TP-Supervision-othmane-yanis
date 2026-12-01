import express from "express";
import mysql from "mysql2/promise";
import ModbusRTU from "modbus-serial";
import cron from "node-cron";
const app = express();
app.use(express.json());

// Connexion à MariaDB
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

const client = new ModbusRTU();

// Test backend
app.get("/api/test", (req, res) => {
  res.json({ message: "Backend OK" });
});

// Test MariaDB
app.get("/api/db-test", async (req, res) => {
  try {
    const [tables] = await db.query("SHOW TABLES");

    res.json({
      message: "Connexion MariaDB OK",
      tables: tables
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Erreur MariaDB"
    });
  }
});

/* ---------------------------------------------------------------ROUTES API AUTOMATES------------------------------------------------*/
/* GET : récupérer tous les automates */
app.get("/api/automates", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM automates");
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

/* POST : ajouter un automate */
app.post("/api/automates", async (req, res) => {
  try {

    console.log("Body reçu :", req.body);
    console.log("Content-Type :", req.headers["content-type"]);
    const { nom, adresse_ip, port = 502, unit_id = 1 } = req.body;

    if (!nom || !adresse_ip) {
      return res.status(400).json({
        message: "Nom et adresse IP obligatoires"
      });
    }

    const [result] = await db.query(
      "INSERT INTO automates (nom, adresse_ip, port, unit_id) VALUES (?, ?, ?, ?)",
      [nom, adresse_ip, port, unit_id]
    );

    res.status(201).json({
      message: "Automate ajouté",
      id: result.insertId
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

/* PUT : modifier un automate */
app.put("/api/automates/:id", async (req, res) => {
  try {
    const { nom, adresse_ip, port, unit_id } = req.body;

    if (!nom || !adresse_ip || port == null || unit_id == null) {
      return res.status(400).json({
        message: "Tous les champs sont obligatoires"
      });
    }

    const [result] = await db.query(
      "UPDATE automates SET nom=?, adresse_ip=?, port=?, unit_id=? WHERE id=?",
      [nom, adresse_ip, port, unit_id, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Automate introuvable"
      });
    }

    res.json({ message: "Automate modifié" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

/* DELETE : supprimer un automate */
app.delete("/api/automates/:id", async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM automates WHERE id=?",
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Automate introuvable"
      });
    }

    res.json({ message: "Automate supprimé" });
  } catch (error) {
    console.error(error);
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        message: "Cet automate possède des variables associées"
      });
    }
    res.status(500).json({ message: "Erreur serveur" });
  }
});


/* ---------------------------------------------------------------ROUTES API VARIABLES------------------------------------------------*/
/* GET : récupérer toutes les variables */
app.get("/api/variables", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT variables.*, automates.nom AS nom_automate
      FROM variables
      JOIN automates ON variables.automate_id = automates.id
    `);

    res.json(rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});


/* POST : ajouter une variable */
app.post("/api/variables", async (req, res) => {
  try {
    const {
      automate_id,
      adresse_variable,
      nom,
      frequence_secondes,
      commentaire = null,
      type = "BOOL",
      etat = true
    } = req.body;

    if (
      !Number.isInteger(Number(automate_id)) ||
      Number(automate_id) <= 0 ||
      typeof adresse_variable !== "string" ||
      !adresse_variable.trim() ||
      typeof nom !== "string" ||
      !nom.trim() ||
      !Number.isInteger(Number(frequence_secondes)) ||
      Number(frequence_secondes) <= 0 ||
      !["BOOL", "INT", "REAL"].includes(type) ||
      ![true, false, 1, 0].includes(etat)
    ) {
      return res.status(400).json({
        message: "Informations de la variable invalides"
      });
    }

    const [result] = await db.query(
      `INSERT INTO variables
       (automate_id, adresse_variable, nom, frequence_secondes,
        commentaire, type, etat)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        automate_id,
        adresse_variable.trim().toUpperCase(),
        nom.trim(),
        frequence_secondes,
        commentaire,
        type,
        etat ? 1 : 0
      ]
    );

    res.status(201).json({
      message: "Variable ajoutée",
      id: result.insertId
    });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({
        message: "Automate inexistant"
      });
    }

    res.status(500).json({ message: "Erreur serveur" });
  }
});


/* PUT : modifier une variable */
app.put("/api/variables/:id", async (req, res) => {
  try {
    const {
      automate_id,
      adresse_variable,
      nom,
      frequence_secondes,
      commentaire = null,
      type,
      etat
    } = req.body;

    if (
      !Number.isInteger(Number(automate_id)) ||
      Number(automate_id) <= 0 ||
      typeof adresse_variable !== "string" ||
      !adresse_variable.trim() ||
      typeof nom !== "string" ||
      !nom.trim() ||
      !Number.isInteger(Number(frequence_secondes)) ||
      Number(frequence_secondes) <= 0 ||
      !["BOOL", "INT", "REAL"].includes(type) ||
      ![true, false, 1, 0].includes(etat)
    ) {
      return res.status(400).json({
        message: "Tous les champs obligatoires doivent être valides"
      });
    }

    const [result] = await db.query(
      `UPDATE variables
       SET automate_id=?, adresse_variable=?, nom=?,
           frequence_secondes=?, commentaire=?, type=?, etat=?
       WHERE id=?`,
      [
        automate_id,
        adresse_variable.trim().toUpperCase(),
        nom.trim(),
        frequence_secondes,
        commentaire,
        type,
        etat ? 1 : 0,
        req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Variable introuvable"
      });
    }

    res.json({ message: "Variable modifiée" });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({
        message: "Automate inexistant"
      });
    }

    res.status(500).json({ message: "Erreur serveur" });
  }
});



/* DELETE : supprimer une variable */
app.delete("/api/variables/:id", async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM variables WHERE id=?",
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Variable introuvable"
      });
    }

    res.json({ message: "Variable supprimée" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

/* ---------------------------------------------------------------FONCTION QUI CHERCHE VARIABLE DANS AUTOMATE------------------------------------------------*/
async function lireVariable(variable) {
  const client = new ModbusRTU();

  try {
    client.setTimeout(3000);

    await client.connectTCP(variable.adresse_ip, {
      port: Number(variable.port)
    });

    client.setID(Number(variable.unit_id));

    let valeur;
    const adresseVariable = variable.adresse_variable.toUpperCase();

    // CAS 1 : variable %M (BOOL)
    if (/^%?M\d+$/.test(adresseVariable) &&
        variable.type === "BOOL") {

      const adresse = Number(adresseVariable.replace(/^%?M/, ""));

      const resultat = await client.readCoils(adresse, 1);

      valeur = resultat.data[0] ? 1 : 0;
    }

    // CAS 2 : variable %MW (INT)
    else if (/^%?MW\d+$/.test(adresseVariable) &&
             variable.type === "INT") {

      const adresse = Number(adresseVariable.replace(/^%?MW/, ""));

      const resultat = await client.readHoldingRegisters(adresse, 1);

      const brut = resultat.data[0];

      // Conversion en entier signé
      valeur = brut >= 32768 ? brut - 65536 : brut;
    }
      //CAS 3 : Variable %MW (REAL)
    else if (/^%?MW\d+$/.test(adresseVariable) &&
         variable.type === "REAL") {

    const adresse = Number(adresseVariable.replace(/^%?MW/, ""));

   // Lire deux registres consécutifs
     const resultat = await client.readHoldingRegisters(adresse, 2);

   // Convertir les deux mots en REAL 32 bits
   const buffer = Buffer.alloc(4);

   buffer.writeUInt16BE(resultat.data[1], 0);
   buffer.writeUInt16BE(resultat.data[0], 2);

   valeur = Number(buffer.readFloatBE(0).toFixed(2));
  }

    else {
      throw new Error("Adresse ou type de variable non pris en charge");
    }

    // Enregistrer la mesure dans MariaDB
    await db.query(
      `INSERT INTO mesures (variable_id, valeur, statut)
       VALUES (?, ?, 'OK')`,
      [variable.id, valeur]
    );

    // Affichage de la valeur avec son unité
    const affichage = variable.type === "REAL"
   ? valeur.toFixed(2).replace(".", ",")
   : valeur;

   console.log(
   variable.adresse_variable,
   ":",
   affichage,
   variable.unite || ""
   );

  } catch (error) {
    console.error(variable.nom, ":", error.message);

    await db.query(
      `INSERT INTO mesures
       (variable_id, valeur, statut, message_erreur)
       VALUES (?, NULL, 'ERREUR', ?)`,
      [variable.id, error.message.substring(0, 255)]
    ).catch(console.error);

  } finally {
    client.close();
  }
}

/* ---------------------------------------------------------------FONCTION QUI GERE LES FREQUENCES------------------------------------------------*/

const dernierPassage = new Map();
const enCours = new Set();

cron.schedule("* * * * * *", async () => {
  try {
    // Récupérer les variables actives et leurs automates
    const [variables] = await db.query(`
    SELECT
    v.id,
    v.nom,
    v.adresse_variable,
    v.type,
    v.unite,
    v.frequence_secondes,
    a.adresse_ip,
    a.port,
    a.unit_id
    FROM variables v
    JOIN automates a ON v.automate_id = a.id
    WHERE v.etat = 1
    AND (
      (v.type = 'BOOL' AND v.adresse_variable REGEXP '^%?M[0-9]+$')
      OR
      (v.type = 'INT' AND v.adresse_variable REGEXP '^%?MW[0-9]+$')
      OR
      (v.type = 'REAL' AND v.adresse_variable REGEXP '^%?MW[0-9]+$')
      )
    `);

    for (const variable of variables) {
      const frequence = Number(variable.frequence_secondes);
      const maintenant = Date.now();

      if (!Number.isInteger(frequence) || frequence <= 0) {
        continue;
      }

      // Ne pas lancer deux lectures de la même variable
      if (enCours.has(variable.id)) {
        continue;
      }

      const derniere = dernierPassage.get(variable.id) ?? 0;

      // Est-ce que la fréquence est écoulée ?
      if (maintenant - derniere >= frequence * 1000) {

        dernierPassage.set(variable.id, maintenant);
        enCours.add(variable.id);

        lireVariable(variable).finally(() => {
          enCours.delete(variable.id);
        });
      }
    }

  } catch (error) {
    console.error("Erreur CRON :", error.message);
  }

}, { noOverlap: true });




















/* ---------------------------------------------------------------CONNEXION MODBUS------------------------------------------------*/
app.listen(3000, "0.0.0.0", () => {
  console.log("Backend démarré sur le port 3000");
});

/* TEST CONNEXION */
app.get("/test", async (req, res) => {
  try {
  // Connexion au M580
await client.connectTCP("172.16.1.24", {
  port: 502
});

client.setID(1);

// Lecture du bit mémoire exposé à l'adresse 100
const resultat = await client.readCoils(100, 1);

res.json( "Bit à" + resultat.data[0]);

client.close();

/*  try {
    // Connexion au M580
    await client.connectTCP("172.16.1.24", {
      port: 502
    });

    client.setID(1);

    // Lecture d'une entrée numérique
    const resultat = await client.readDiscreteInputs(adresseModbus, 1);

    res.json("Bit à " + resultat.data[0]);

    client.close();

  } catch (error) {
    console.error(error);
    client.close();
    res.status(500).json({ message: "Erreur serveur" });
  }
});*/

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

async function lireRegistre(client, type, adresse) {
  let resultat;

  switch (type) {
    case "coil":
      resultat = await client.readCoils(adresse, 1);
      break;

    case "discrete_input":
      resultat = await client.readDiscreteInputs(adresse, 1);
      break;

    case "holding_register":
      resultat = await client.readHoldingRegisters(adresse, 1);
      break;

    case "input_register":
      resultat = await client.readInputRegisters(adresse, 1);
      break;

    default:
      throw new Error("Type Modbus inconnu");
  }

  return resultat.data[0];
}