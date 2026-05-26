package api

import (
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/mitendra05/pass_gen/internal/config"
	"github.com/mitendra05/pass_gen/internal/handlers"
	"github.com/mitendra05/pass_gen/internal/middleware"
)

func NewRouter(cfg *config.Config) *gin.Engine {
	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.AllowedOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	authHandler := handlers.NewAuthHandler(cfg.JWTSecret, cfg.JWTExpiry)
	credHandler := &handlers.CredentialHandler{}
	aiHandler := handlers.NewAIHandler(cfg.AnthropicKey)

	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok", "version": "1.0.0"})
	})

	auth := r.Group("/api/auth")
	{
		auth.POST("/register", authHandler.Register)
		auth.POST("/login", authHandler.Login)
		auth.GET("/me", middleware.Auth(cfg.JWTSecret), authHandler.GetMe)
		auth.PUT("/pin", middleware.Auth(cfg.JWTSecret), authHandler.UpdatePIN)
	}

	api := r.Group("/api", middleware.Auth(cfg.JWTSecret))
	{
		creds := api.Group("/credentials")
		{
			creds.GET("", credHandler.List)
			creds.GET("/match", credHandler.GetByURL)
			creds.POST("", credHandler.Create)
			creds.GET("/:id", credHandler.Get)
			creds.PUT("/:id", credHandler.Update)
			creds.DELETE("/:id", credHandler.Delete)
		}

		api.POST("/generate-password", credHandler.GeneratePassword)

		aiGroup := api.Group("/ai")
		{
			aiGroup.POST("/analyze", aiHandler.AnalyzePassword)
			aiGroup.POST("/categorize", aiHandler.SmartCategorize)
			aiGroup.GET("/tip", aiHandler.SecurityTip)
		}
	}

	return r
}
