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
    nom VARCHAR(100) NOT NULL,
    registre INT NOT NULL,
    frequence_secondes INT NOT NULL,
    actif BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (automate_id)
        REFERENCES automates(id)
);

CREATE TABLE IF NOT EXISTS mesures (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    variable_id INT NOT NULL,
    valeur DOUBLE NOT NULL,
    horodatage DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (variable_id)
        REFERENCES variables(id)
);

