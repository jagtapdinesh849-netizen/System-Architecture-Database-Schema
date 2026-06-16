CREATE DATABASE IF NOT EXISTS github_analyzer;
USE github_analyzer;

CREATE TABLE IF NOT EXISTS github_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(150),
    bio TEXT,
    location VARCHAR(100),
    public_repos INT DEFAULT 0,
    followers INT DEFAULT 0,
    following INT DEFAULT 0,
    
    -- Advanced Synthesized Analytical Engines --
    engagement_score DECIMAL(10,2) DEFAULT 0.00,
    top_languages VARCHAR(255) DEFAULT 'None detected',
    account_age_years DECIMAL(5,2) DEFAULT 0.00,
    
    -- Telemetry Metadata --
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);