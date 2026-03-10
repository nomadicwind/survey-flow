package main

import (
	"fmt"
	"log"

	"survey-flow/config"
	"survey-flow/handlers"
	"survey-flow/middleware"
	"survey-flow/models"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func main() {
	cfg := config.Load()
	middleware.JWTSecret = []byte(cfg.JWTSecret)

	// Database
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		cfg.DBHost, cfg.DBPort, cfg.DBUser, cfg.DBPassword, cfg.DBName)
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	// Auto migrate
	if err := models.AutoMigrate(db); err != nil {
		log.Fatal("Failed to migrate:", err)
	}

	// Seed admin user
	seedAdmin(db)

	// Redis
	opt, _ := redis.ParseURL(cfg.RedisURL)
	rdb := redis.NewClient(opt)

	// Handlers
	authH := &handlers.AuthHandler{DB: db}
	surveyH := &handlers.SurveyHandler{DB: db}
	questionH := &handlers.QuestionHandler{DB: db}
	responseH := &handlers.ResponseHandler{DB: db, Redis: rdb}
	statsH := &handlers.StatsHandler{DB: db, Redis: rdb}

	// Router
	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
	}))

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	api := r.Group("/api")
	{
		// Auth (public)
		auth := api.Group("/auth")
		{
			auth.POST("/login", authH.Login)
			auth.POST("/refresh", authH.Refresh)
		}

		// Public fill endpoint (with optional auth)
		api.GET("/surveys/:id/fill", surveyH.Get)
		api.POST("/surveys/:id/responses", optionalAuth(), responseH.Submit)

		// Protected routes
		protected := api.Group("")
		protected.Use(middleware.AuthRequired())
		{
			protected.GET("/auth/me", authH.Me)

			// Surveys
			protected.GET("/surveys", surveyH.List)
			protected.POST("/surveys", surveyH.Create)
			protected.GET("/surveys/:id", surveyH.Get)
			protected.PUT("/surveys/:id", surveyH.Update)
			protected.DELETE("/surveys/:id", surveyH.Delete)
			protected.POST("/surveys/:id/publish", surveyH.Publish)
			protected.POST("/surveys/:id/close", surveyH.Close)

			// Questions
			protected.POST("/surveys/:id/questions", questionH.BatchSave)
			protected.PUT("/surveys/:id/questions/order", questionH.UpdateOrder)

			// Responses
			protected.GET("/surveys/:id/responses", responseH.List)
			protected.GET("/surveys/:id/responses/:rid", responseH.GetOne)

			// Stats
			protected.GET("/surveys/:id/stats", statsH.GetStats)
			protected.GET("/surveys/:id/stats/export", statsH.Export)
		}
	}

	log.Printf("Server starting on :%s", cfg.Port)
	r.Run(":" + cfg.Port)
}

func seedAdmin(db *gorm.DB) {
	var count int64
	db.Model(&models.User{}).Where("username = ?", "admin").Count(&count)
	if count == 0 {
		hash, _ := bcrypt.GenerateFromPassword([]byte("admin123"), 12)
		admin := models.User{
			ID:         uuid.New(),
			Username:   "admin",
			Email:      "admin@company.com",
			Password:   string(hash),
			AuthSource: "local",
			Role:       "admin",
		}
		db.Create(&admin)
		log.Println("Admin user created: admin / admin123")
	}
}

func optionalAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		auth := c.GetHeader("Authorization")
		if auth != "" {
			middleware.AuthRequired()(c)
			return
		}
		c.Next()
	}
}
