-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Creato il: Nov 28, 2026 alle 00:20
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
(14, 'Sviluppo Mobile', 'Tecnologie dei sistemi informatici');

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
(1, '2026-02-04', '16:00:00', 'Riccione', 1, 14, NULL),
(2, '2026-02-08', '12:00:00', 'Lugo', 1, 14, NULL),
(3, '2026-02-11', '16:00:00', 'Cesenatico', 1, 18, NULL),
(4, '2026-03-03', '18:00:00', 'Rimini', 3, 17, NULL),
(6, '2026-02-10', '14:00:00', 'Riccione', 2, 16, NULL),
(8, '2026-02-08', '11:00:00', 'Forlì', 5, 17, 1),
(9, '2026-02-25', '18:00:00', 'Lugo', 4, 17, NULL),
(10, '2026-02-18', '10:00:00', 'Imola', 4, 17, NULL),
(11, '2026-02-18', '12:00:00', 'Imola', 2, 17, 19),
(12, '2026-03-10', '18:00:00', 'Riccione', 5, 14, NULL),
(14, '2026-02-07', '10:00:00', 'Cesenatico', 5, 14, NULL),
(15, '2026-02-10', '12:00:00', 'Faenza', 4, 14, NULL),
(17, '2026-02-17', '15:00:00', 'Cesena', 5, 14, NULL),
(18, '2026-02-19', '16:00:00', 'Cesena', 5, 1, NULL),
(19, '2026-02-15', '18:00:00', 'Rimini', 2, 16, NULL),
(51, '2026-02-11', '09:00:00', 'Online', 2, 18, 16),
(52, '2026-02-02', '16:00:00', 'Online', 5, 20, NULL),
(53, '2026-02-23', '17:00:00', 'Ningbo', 1, 17, 16),
(66, '2026-02-01', '21:20:00', 'aa', 1, 19, NULL),
(67, '2026-02-19', '17:50:00', 'Cattolica', 2, 19, NULL),
(68, '2026-02-01', '02:54:00', 'proveeeeeee', 14, 19, NULL),
(69, '2026-02-05', '18:00:00', 'Online', 1, 20, 1);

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
--

INSERT INTO `utenti` (`Id`, `Nome`, `Cognome`, `Matricola`, `Email`, `Password`, `Ruolo`, `token_version`, `failed_login_attempts`, `locked_until`) VALUES
(1, 'andrea', 'tonini', 1146765, 'andrea.tonini4@studio.unibo.it', '$2b$10$ZWscbAUaMkLfLKh61PjgAu/OTAEm4UQqNs0sP0Tv8mHlPHrmBfgbG', 'admin', 0, 0, NULL),
(14, 'Prova', 'Tonini', 1231232132, 'aaaaa@aaaa.com', '$2b$10$dH/Mdt4CEwJr.SlgT2hBAOHdgP9DA4LqPa.NJOPz27jM3KqcQ7Xbe', 'user', 0, 0, NULL),
(16, 'Prova', 'Prova', 123123123, 'a@a', '$2b$10$bHGaVXRUu9jgoJnI6WMiI.T7loY0fqQrAAQjqgtWeqVnPuX8Flaj6', 'user', 0, 0, NULL),
(17, 'Lu', 'Zhang', 8888888, 'lu@zhang', '$2b$10$x8VaCh8rZg8KfcFgZsRqu.vHgFQYIvAv9XpHMhBnrPyFn3IHDM42C', 'user', 0, 0, NULL),
(18, 'Lisandro', 'Antonioli', 1231231, 'lisandroantonioli@studio.unibo.it', '$2b$10$ntdS0/Frqpepf8IefqM/OeQi4Dc2jC8t/uJ4E5DyzWmt583dv2ErK', 'user', 0, 0, NULL),
(19, 'Patrik', 'Kossi', 19191919, 'swanton@viper.it', '$2b$10$g8ncH5Nv1VcWdxjQ0OxbHOOFRNIzc8fGUFZtUpQYhH2zvt9jHyweO', 'user', 0, 0, NULL),
(20, 'Alessandro', 'Bruno', 11111111, 'alessandro@gmail.com', '$2b$10$lUzGBDQdgu3NNMfh7TxyZeFqmpDJCgaUfn4M5I4BKLkHjwR3IDAP6', 'user', 0, 0, NULL);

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
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT per la tabella `prenotazioni`
--
ALTER TABLE `prenotazioni`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=70;

--
-- AUTO_INCREMENT per la tabella `utenti`
--
ALTER TABLE `utenti`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=21;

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
