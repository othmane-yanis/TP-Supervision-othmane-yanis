CREATE DATABASE IF NOT EXISTS supervision_db;

USE supervision_db;

CREATE TABLE IF NOT EXISTS automates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    adresse_ip VARCHAR(45) NOT NULL,
    port INT DEFAULT 502,
    unit_id INT DEFAULT 1
);

CREATE TABLE IF NOT EXISTS variables (
    id INT AUTO_INCREMENT PRIMARY KEY,
    automate_id INT NOT NULL,
    adresse_variable VARCHAR(40) NOT NULL,
    nom VARCHAR(100) NOT NULL,
    frequence_secondes INT NOT NULL,
    commentaire TEXT,
    type ENUM('BOOL', 'INT', 'REAL') NOT NULL DEFAULT 'BOOL',
    etat BOOLEAN NOT NULL DEFAULT TRUE,
    unite VARCHAR(20) DEFAULT NULL,

    FOREIGN KEY (automate_id)
        REFERENCES automates(id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mesures (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    variable_id INT NOT NULL,
    valeur DOUBLE NULL,
    horodatage DATETIME DEFAULT CURRENT_TIMESTAMP,
    statut ENUM('OK', 'ERREUR') NOT NULL DEFAULT 'OK',
    message_erreur VARCHAR(255),

    FOREIGN KEY (variable_id)
        REFERENCES variables(id)
        ON DELETE CASCADE
);
SELECT * FROM automates;

#ALTER TABLE variables
#ADD COLUMN unite VARCHAR(20) DEFAULT NULL;