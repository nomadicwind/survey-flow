package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"

	"survey-flow/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

type ResponseHandler struct {
	DB    *gorm.DB
	Redis *redis.Client
}

func (h *ResponseHandler) Submit(c *gin.Context) {
	surveyID := c.Param("id")

	// Check survey is active
	var survey models.Survey
	if err := h.DB.First(&survey, "id = ?", surveyID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "survey not found"})
		return
	}
	if survey.Status != "active" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "survey is not active"})
		return
	}

	var input struct {
		Answers []models.Answer `json:"answers"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	resp := models.Response{
		SurveyID:  uuid.MustParse(surveyID),
		IPAddress: c.ClientIP(),
	}

	// Set user if authenticated
	if userID, exists := c.Get("user_id"); exists {
		uid := userID.(uuid.UUID)
		resp.UserID = &uid

		// Duplicate check disabled for testing (re-enable in production)
		// var count int64
		// h.DB.Model(&models.Response{}).Where("survey_id = ? AND user_id = ?", surveyID, uid).Count(&count)
		// if count > 0 {
		// 	c.JSON(http.StatusConflict, gin.H{"error": "already submitted"})
		// 	return
		// }
	}

	tx := h.DB.Begin()
	if err := tx.Create(&resp).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to submit"})
		return
	}

	for i := range input.Answers {
		input.Answers[i].ResponseID = resp.ID
		if input.Answers[i].ID == uuid.Nil {
			input.Answers[i].ID = uuid.New()
		}
	}

	if len(input.Answers) > 0 {
		if err := tx.Create(&input.Answers).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save answers"})
			return
		}
	}
	tx.Commit()

	// Update Redis stats asynchronously
	go h.updateRedisStats(surveyID, input.Answers)

	c.JSON(http.StatusCreated, gin.H{"message": "submitted", "response_id": resp.ID})
}

func (h *ResponseHandler) updateRedisStats(surveyID string, answers []models.Answer) {
	if h.Redis == nil {
		return
	}
	ctx := context.Background()
	h.Redis.Incr(ctx, fmt.Sprintf("survey:%s:response_count", surveyID))

	for _, ans := range answers {
		key := fmt.Sprintf("survey:%s:stats:%s", surveyID, ans.QuestionID)
		var val map[string]interface{}
		json.Unmarshal([]byte(ans.Value), &val)

		if selected, ok := val["selected"]; ok {
			if arr, ok := selected.([]interface{}); ok {
				for _, v := range arr {
					idx := fmt.Sprintf("%v", v)
					h.Redis.HIncrBy(ctx, key, idx, 1)
				}
			}
		}
		if rating, ok := val["rating"]; ok {
			r := fmt.Sprintf("%v", rating)
			h.Redis.HIncrBy(ctx, key, r, 1)
		}
	}
}

func (h *ResponseHandler) List(c *gin.Context) {
	surveyID := c.Param("id")
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ := strconv.Atoi(c.DefaultQuery("size", "20"))

	var responses []models.Response
	var total int64

	h.DB.Model(&models.Response{}).Where("survey_id = ?", surveyID).Count(&total)
	h.DB.Preload("Answers").Preload("User").
		Where("survey_id = ?", surveyID).
		Order("submitted_at DESC").
		Offset((page - 1) * size).Limit(size).
		Find(&responses)

	c.JSON(http.StatusOK, gin.H{
		"data":  responses,
		"total": total,
		"page":  page,
		"size":  size,
	})
}

func (h *ResponseHandler) GetOne(c *gin.Context) {
	rid := c.Param("rid")
	var resp models.Response
	if err := h.DB.Preload("Answers").Preload("User").First(&resp, "id = ?", rid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "response not found"})
		return
	}
	c.JSON(http.StatusOK, resp)
}
