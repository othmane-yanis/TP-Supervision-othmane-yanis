
const ModbusRTU = require("modbus-serial");

// Lire une variable sur un automate
async function lireVariableModbus(automate, variable) {
  const client = new ModbusRTU();

  try {
    // Temps maximum de réponse
    client.setTimeout(3000);

    // Connexion à l'automate
    await client.connectTCP(automate.adresse_ip, {
      port: Number(automate.port)
    });

    // Identifiant Modbus
    client.setID(Number(automate.unit_id));

    // Lecture d'un registre Modbus
    const resultat = await client.readHoldingRegisters(
      Number(variable.registre),
      1
    );

    const valeur = resultat.data[0];

    return {
      nom: variable.nom,
      registre: variable.registre,
      valeur_brute: valeur,
      horodatage: new Date().toISOString()
    };

  } finally {
    client.close();
  }
}

module.exports = { lireVariableModbus };
