package config

import (
	"os"
	"time"
)

type Config struct {
	Port           string
	DBPath         string
	JWTSecret      string
	JWTExpiry      time.Duration
	AnthropicKey   string
	AllowedOrigins []string
}

func Load() *Config {
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		jwtSecret = "change-this-in-production-use-env-var"
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = "./passgen.db"
	}

	return &Config{
		Port:         port,
		DBPath:       dbPath,
		JWTSecret:    jwtSecret,
		JWTExpiry:    15 * time.Minute,
		AnthropicKey: os.Getenv("ANTHROPIC_API_KEY"),
		AllowedOrigins: []string{
			"http://localhost:5173",
			"http://localhost:3000",
			"chrome-extension://*",
		},
	}
}
