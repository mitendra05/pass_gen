package main

import (
	"log"

	"github.com/mitendra05/pass_gen/internal/api"
	"github.com/mitendra05/pass_gen/internal/config"
	"github.com/mitendra05/pass_gen/internal/database"
)

func main() {
	cfg := config.Load()

	if err := database.Init(cfg.DBPath); err != nil {
		log.Fatalf("failed to initialize database: %v", err)
	}
	log.Printf("Database initialized at %s", cfg.DBPath)

	router := api.NewRouter(cfg)

	log.Printf("PassGen API server starting on :%s", cfg.Port)
	if err := router.Run(":" + cfg.Port); err != nil {
		log.Fatalf("server failed: %v", err)
	}
}
