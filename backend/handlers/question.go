package handlers

import (
	"net/http"

	"survey-flow/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type QuestionHandler struct {
	DB *gorm.DB
}

func (h *QuestionHandler) BatchSave(c *gin.Context) {
	surveyID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid survey id"})
		return
	}

	var body struct {
		Questions []models.Question `json:"questions"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	questions := body.Questions

	tx := h.DB.Begin()
	// Delete existing questions
	tx.Where("survey_id = ?", surveyID).Delete(&models.Question{})

	for i := range questions {
		questions[i].SurveyID = surveyID
		questions[i].SortOrder = i
		if questions[i].ID == uuid.Nil {
			questions[i].ID = uuid.New()
		}
	}

	if len(questions) > 0 {
		if err := tx.Create(&questions).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save questions"})
			return
		}
	}

	tx.Commit()
	c.JSON(http.StatusOK, questions)
}

func (h *QuestionHandler) UpdateOrder(c *gin.Context) {
	var orders []struct {
		ID    uuid.UUID `json:"id"`
		Order int       `json:"sort_order"`
	}
	if err := c.ShouldBindJSON(&orders); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	tx := h.DB.Begin()
	for _, o := range orders {
		tx.Model(&models.Question{}).Where("id = ?", o.ID).Update("sort_order", o.Order)
	}
	tx.Commit()
	c.JSON(http.StatusOK, gin.H{"message": "order updated"})
}
