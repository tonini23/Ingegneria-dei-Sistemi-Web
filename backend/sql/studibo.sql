-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Creato il: Dic 02, 2026 alle 01:12
-- Versione del server: 10.4.32-MariaDB
-- Versione PHP: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `studibo`
--

-- --------------------------------------------------------

--
-- Struttura della tabella `materie`
--

CREATE TABLE `materie` (
  `Id` int(11) NOT NULL,
  `Nome` varchar(128) NOT NULL,
  `Corso` varchar(128) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dump dei dati per la tabella `materie`
--

INSERT INTO `materie` (`Id`, `Nome`, `Corso`) VALUES
(1, 'Ingegneria dei sistemi web', 'Tecnologie dei sistemi informatici'),
(2, 'Base di dati', 'Tecnologie dei sistemi informatici'),
(3, 'Elementi di Architetture degli Elaboratori e Sistemi Operativi', 'Tecnologie dei sistemi informatici'),
(4, 'Elementi di Matematica per l\'Informatica', 'Tecnologie dei sistemi informatici'),
(5, 'Programmazione', 'Tecnologie dei sistemi informatici'),
(6, 'Reti di Calcolatori e Programmazione di Rete', 'Tecnologie dei sistemi informatici'),
(7, 'Fondamenti di Sistemi Web', 'Tecnologie dei sistemi informatici'),
(8, 'Sviluppo di Applicazioni Software Complesse', 'Tecnologie dei sistemi informatici'),
(9, 'Programmazione di Sistemi Embedded e IoT', 'Tecnologie dei sistemi informatici'),
(10, 'Sicurezza dei Sistemi Informatici', 'Tecnologie dei sistemi informatici'),
(11, 'Interazione Uomo-Macchina', 'Tecnologie dei sistemi informatici'),
(12, 'Sistemi Distribuiti e Cloud', 'Tecnologie dei sistemi informatici'),
(13, 'Machine Learning e Intelligenza artificiale', 'Tecnologie dei sistemi informatici'),
(14, 'Sviluppo Mobile', 'Tecnologie dei sistemi informatici'),
(15, 'Laboratorio di Sicurezza dei Sistemi e Privacy', 'Tecnologie dei sistemi informatici');

-- --------------------------------------------------------

--
-- Struttura della tabella `prenotazioni`
--

CREATE TABLE `prenotazioni` (
  `Id` int(11) NOT NULL,
  `Data` date NOT NULL,
  `Ora` time NOT NULL,
  `Localita` varchar(120) NOT NULL,
  `id_materia` int(11) NOT NULL,
  `id_tutor` int(11) DEFAULT NULL,
  `id_studente` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dump dei dati per la tabella `prenotazioni`
--

INSERT INTO `prenotazioni` (`Id`, `Data`, `Ora`, `Localita`, `id_materia`, `id_tutor`, `id_studente`) VALUES
(1, '2026-12-10', '15:00:00', 'Cesena', 15, 1, NULL),
(2, '2026-12-12', '10:30:00', 'Online', 10, 1, 2),
(3, '2026-12-14', '16:00:00', 'Bologna', 1, 2, NULL),
(4, '2026-12-15', '14:00:00', 'Cesena', 15, 3, NULL),
(5, '2026-12-16', '11:00:00', 'Rimini', 2, 3, 1),
(6, '2026-12-18', '17:30:00', 'Online', 5, 4, NULL),
(7, '2026-12-19', '09:30:00', 'Forlì', 6, 4, 2),
(8, '2026-12-21', '15:30:00', 'Cesena', 15, 5, NULL),
(9, '2027-01-11', '10:00:00', 'Online', 12, 5, 3),
(10, '2027-01-13', '16:30:00', 'Bologna', 13, 2, NULL),
(11, '2027-01-15', '14:30:00', 'Cesena', 10, 3, NULL),
(12, '2027-01-18', '18:00:00', 'Online', 15, 1, 4);

-- --------------------------------------------------------

--
-- Struttura della tabella `utenti`
--

CREATE TABLE `utenti` (
  `Id` int(11) NOT NULL,
  `Nome` varchar(64) NOT NULL,
  `Cognome` varchar(64) NOT NULL,
  `Matricola` bigint(20) NOT NULL,
  `Email` varchar(64) NOT NULL,
  `Password` varchar(255) NOT NULL,
  `Ruolo` enum('user','admin') NOT NULL DEFAULT 'user',
  `token_version` int(11) NOT NULL DEFAULT 0,
  `failed_login_attempts` int(11) NOT NULL DEFAULT 0,
  `locked_until` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dump dei dati per la tabella `utenti`
-- (Password hashate con Argon2id: m=19456 KiB, t=2, p=1)
--

INSERT INTO `utenti` (`Id`, `Nome`, `Cognome`, `Matricola`, `Email`, `Password`, `Ruolo`, `token_version`, `failed_login_attempts`, `locked_until`) VALUES
(1, 'Andrea', 'Tonini', 1146765, 'andrea.tonini4@studio.unibo.it', '$argon2id$v=19$m=19456,t=2,p=1$yUxB+f1GTOZkfHM+fe2W6A$aAWy+odR8MruTU3LGhiTUXsfQ7c0doiBdUYElDwwMJc', 'admin', 0, 0, NULL),
(2, 'Marco', 'Rossi', 1234567, 'marco.rossi@studio.unibo.it', '$argon2id$v=19$m=19456,t=2,p=1$JU7pnUh3Zt24Tn9ICmmKnQ$2iC/IjuP3Mgz2m360rEPndgGK9l4A/2G3xfa9IZu2c4', 'user', 0, 0, NULL),
(3, 'Giulia', 'Bianchi', 2345678, 'giulia.bianchi@studio.unibo.it', '$argon2id$v=19$m=19456,t=2,p=1$WMeGj6flG9M1D8lwgfMq3g$DpddCl3ZcWxg5GK0PeinGib9thXvxAwl+qS4RUUJyXI', 'user', 0, 0, NULL),
(4, 'Luca', 'Verdi', 3456789, 'luca.verdi@studio.unibo.it', '$argon2id$v=19$m=19456,t=2,p=1$bgEFLLfDpKoCuE1rx8EoIA$zV0L8wRr9TTqlefLO2a20xYRHcUEXzpLx3xZ3R1CCAk', 'user', 0, 0, NULL),
(5, 'Elena', 'Conti', 4567890, 'elena.conti@studio.unibo.it', '$argon2id$v=19$m=19456,t=2,p=1$bXF2HQavIJ+LciqagNKP3w$s7oSCmHj5qCvY+BDFiUzSn6bP9q3c5rJl2dpb16qYXs', 'user', 0, 0, NULL);

-- --------------------------------------------------------

--
-- Struttura della tabella `audit_logs` (append-only applicativo per A09:2025)
--

CREATE TABLE `audit_logs` (
  `Id` bigint(20) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `event_type` varchar(64) NOT NULL,
  `actor_user_id` int(11) DEFAULT NULL,
  `ip_address` varchar(64) DEFAULT NULL,
  `target_resource` varchar(128) DEFAULT NULL,
  `outcome` enum('SUCCESS','FAILURE','BLOCKED','ALERT') NOT NULL,
  `details` varchar(512) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Struttura della tabella `uploaded_files` (metadati + integrità SHA-256 per A01/A08:2025)
--

CREATE TABLE `uploaded_files` (
  `Id` int(11) NOT NULL,
  `owner_id` int(11) NOT NULL,
  `stored_name` varchar(128) NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `mime_type` varchar(128) NOT NULL,
  `size_bytes` int(11) NOT NULL,
  `sha256_hash` char(64) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indici per le tabelle scaricate
--

--
-- Indici per le tabelle `materie`
--
ALTER TABLE `materie`
  ADD PRIMARY KEY (`Id`);

--
-- Indici per le tabelle `prenotazioni`
--
ALTER TABLE `prenotazioni`
  ADD PRIMARY KEY (`Id`),
  ADD KEY `studente` (`id_studente`),
  ADD KEY `tutor` (`id_tutor`),
  ADD KEY `materia` (`id_materia`);

--
-- Indici per le tabelle `utenti`
--
ALTER TABLE `utenti`
  ADD PRIMARY KEY (`Id`),
  ADD UNIQUE KEY `uq_utenti_email` (`Email`),
  ADD UNIQUE KEY `uq_utenti_matricola` (`Matricola`);

--
-- Indici per le tabelle `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`Id`),
  ADD KEY `idx_audit_event_time` (`event_type`, `created_at`);

--
-- Indici per le tabelle `uploaded_files`
--
ALTER TABLE `uploaded_files`
  ADD PRIMARY KEY (`Id`),
  ADD UNIQUE KEY `uq_uploaded_stored_name` (`stored_name`),
  ADD KEY `idx_uploaded_owner` (`owner_id`);

--
-- AUTO_INCREMENT per le tabelle scaricate
--

--
-- AUTO_INCREMENT per la tabella `materie`
--
ALTER TABLE `materie`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- AUTO_INCREMENT per la tabella `prenotazioni`
--
ALTER TABLE `prenotazioni`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT per la tabella `utenti`
--
ALTER TABLE `utenti`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT per la tabella `audit_logs`
--
ALTER TABLE `audit_logs`
  MODIFY `Id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT per la tabella `uploaded_files`
--
ALTER TABLE `uploaded_files`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Limiti per le tabelle scaricate
--

--
-- Limiti per la tabella `prenotazioni`
--
ALTER TABLE `prenotazioni`
  ADD CONSTRAINT `fk_prenotazioni_studente` FOREIGN KEY (`id_studente`) REFERENCES `utenti` (`Id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_prenotazioni_tutor` FOREIGN KEY (`id_tutor`) REFERENCES `utenti` (`Id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_prenotazioni_materia` FOREIGN KEY (`id_materia`) REFERENCES `materie` (`Id`) ON DELETE RESTRICT;

--
-- Limiti per la tabella `uploaded_files`
--
ALTER TABLE `uploaded_files`
  ADD CONSTRAINT `fk_uploaded_files_owner` FOREIGN KEY (`owner_id`) REFERENCES `utenti` (`Id`) ON DELETE CASCADE;


/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
