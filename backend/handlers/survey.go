package handlers

import (
	"net/http"
	"strconv"

	"survey-flow/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type SurveyHandler struct {
	DB *gorm.DB
}

func (h *SurveyHandler) List(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "20"))
	status := c.Query("status")

	var surveys []models.Survey
	var total int64

	q := h.DB.Model(&models.Survey{})
	if status != "" {
		q = q.Where("status = ?", status)
	}

	q.Count(&total)
	q.Preload("Creator").Order("created_at DESC").Offset((page - 1) * size).Limit(size).Find(&surveys)

	c.JSON(http.StatusOK, gin.H{
		"data":  surveys,
		"total": total,
		"page":  page,
		"size":  size,
	})
}

func (h *SurveyHandler) Create(c *gin.Context) {
	var survey models.Survey
	if err := c.ShouldBindJSON(&survey); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")
	survey.CreatorID = userID.(uuid.UUID)
	survey.Status = "draft"

	if err := h.DB.Create(&survey).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create survey"})
		return
	}
	c.JSON(http.StatusCreated, survey)
}

func (h *SurveyHandler) Get(c *gin.Context) {
	id := c.Param("id")
	var survey models.Survey
	if err := h.DB.Preload("Questions", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).Preload("Creator").First(&survey, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "survey not found"})
		return
	}
	c.JSON(http.StatusOK, survey)
}

func (h *SurveyHandler) Update(c *gin.Context) {
	id := c.Param("id")
	var survey models.Survey
	if err := h.DB.First(&survey, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "survey not found"})
		return
	}

	var input struct {
		Title       string       `json:"title"`
		Description string       `json:"description"`
		Settings    models.JSONB `json:"settings"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	h.DB.Model(&survey).Updates(map[string]interface{}{
		"title":       input.Title,
		"description": input.Description,
		"settings":    input.Settings,
	})
	c.JSON(http.StatusOK, survey)
}

func (h *SurveyHandler) Delete(c *gin.Context) {
	id := c.Param("id")
	if err := h.DB.Delete(&models.Survey{}, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "deleted"})
}

func (h *SurveyHandler) Publish(c *gin.Context) {
	h.updateStatus(c, "active")
}

func (h *SurveyHandler) Close(c *gin.Context) {
	h.updateStatus(c, "closed")
}

func (h *SurveyHandler) updateStatus(c *gin.Context, status string) {
	id := c.Param("id")
	result := h.DB.Model(&models.Survey{}).Where("id = ?", id).Update("status", status)
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "survey not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": status})
}
