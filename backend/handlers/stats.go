package handlers

import (
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"net/http"
	"sort"
	"strconv"

	"survey-flow/models"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

type StatsHandler struct {
	DB    *gorm.DB
	Redis *redis.Client
}

type QuestionStats struct {
	QuestionID   string                 `json:"question_id"`
	QuestionType string                 `json:"question_type"`
	Title        string                 `json:"title"`
	Stats        map[string]interface{} `json:"stats"`
}

func (h *StatsHandler) GetStats(c *gin.Context) {
	surveyID := c.Param("id")

	var survey models.Survey
	if err := h.DB.Preload("Questions", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).First(&survey, "id = ?", surveyID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "survey not found"})
		return
	}

	// Get response count
	var responseCount int64
	ctx := context.Background()

	if h.Redis != nil {
		countStr, err := h.Redis.Get(ctx, fmt.Sprintf("survey:%s:response_count", surveyID)).Result()
		if err == nil {
			responseCount, _ = strconv.ParseInt(countStr, 10, 64)
		}
	}
	if responseCount == 0 {
		h.DB.Model(&models.Response{}).Where("survey_id = ?", surveyID).Count(&responseCount)
	}

	// Build stats per question
	var results []QuestionStats
	for _, q := range survey.Questions {
		qs := QuestionStats{
			QuestionID:   q.ID.String(),
			QuestionType: q.Type,
			Title:        q.Title,
			Stats:        make(map[string]interface{}),
		}

		// Try Redis first
		redisKey := fmt.Sprintf("survey:%s:stats:%s", surveyID, q.ID)
		if h.Redis != nil {
			data, err := h.Redis.HGetAll(ctx, redisKey).Result()
			if err == nil && len(data) > 0 {
				distribution := make(map[string]int64)
				for k, v := range data {
					count, _ := strconv.ParseInt(v, 10, 64)
					distribution[k] = count
				}
				qs.Stats["distribution"] = distribution
				results = append(results, qs)
				continue
			}
		}

		// Fallback to DB
		var answers []models.Answer
		h.DB.Where("question_id = ?", q.ID).Find(&answers)

		switch q.Type {
		case "single", "multiple":
			dist := make(map[string]int64)
			for _, a := range answers {
				var val map[string]interface{}
				json.Unmarshal([]byte(a.Value), &val)
				if selected, ok := val["selected"]; ok {
					if arr, ok := selected.([]interface{}); ok {
						for _, v := range arr {
							key := fmt.Sprintf("%v", v)
							dist[key]++
						}
					}
				}
			}
			qs.Stats["distribution"] = dist
		case "rating":
			var total float64
			dist := make(map[string]int64)
			for _, a := range answers {
				var val map[string]interface{}
				json.Unmarshal([]byte(a.Value), &val)
				if r, ok := val["rating"]; ok {
					if rf, ok := r.(float64); ok {
						total += rf
						dist[fmt.Sprintf("%.0f", rf)]++
					}
				}
			}
			qs.Stats["distribution"] = dist
			if len(answers) > 0 {
				qs.Stats["average"] = total / float64(len(answers))
			}
		case "text":
			var texts []string
			for _, a := range answers {
				var val map[string]interface{}
				json.Unmarshal([]byte(a.Value), &val)
				if t, ok := val["text"]; ok {
					texts = append(texts, fmt.Sprintf("%v", t))
				}
			}
			qs.Stats["texts"] = texts
		case "matrix":
			matrixDist := make(map[string]map[string]int64)
			for _, a := range answers {
				var val map[string]interface{}
				json.Unmarshal([]byte(a.Value), &val)
				if m, ok := val["matrix"]; ok {
					if mmap, ok := m.(map[string]interface{}); ok {
						for row, col := range mmap {
							if matrixDist[row] == nil {
								matrixDist[row] = make(map[string]int64)
							}
							matrixDist[row][fmt.Sprintf("%v", col)]++
						}
					}
				}
			}
			qs.Stats["distribution"] = matrixDist
		}

		results = append(results, qs)
	}

	// Get trend data
	type TrendPoint struct {
		Date  string `json:"date"`
		Count int64  `json:"count"`
	}
	var trend []TrendPoint
	h.DB.Model(&models.Response{}).
		Select("DATE(submitted_at) as date, COUNT(*) as count").
		Where("survey_id = ?", surveyID).
		Group("DATE(submitted_at)").
		Order("date ASC").
		Scan(&trend)

	c.JSON(http.StatusOK, gin.H{
		"response_count": responseCount,
		"questions":      results,
		"trend":          trend,
	})
}

func (h *StatsHandler) Export(c *gin.Context) {
	surveyID := c.Param("id")
	format := c.DefaultQuery("format", "csv")

	var survey models.Survey
	h.DB.Preload("Questions", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).First(&survey, "id = ?", surveyID)

	var responses []models.Response
	h.DB.Preload("Answers").Preload("User").Where("survey_id = ?", surveyID).Find(&responses)

	// Build headers
	headers := []string{"提交时间", "提交者"}
	for _, q := range survey.Questions {
		headers = append(headers, q.Title)
	}

	// Build rows
	var rows [][]string
	for _, resp := range responses {
		row := []string{resp.SubmittedAt.Format("2006-01-02 15:04:05")}
		if resp.User != nil {
			row = append(row, resp.User.Username)
		} else {
			row = append(row, "匿名")
		}

		answerMap := make(map[string]models.Answer)
		for _, a := range resp.Answers {
			answerMap[a.QuestionID.String()] = a
		}

		for _, q := range survey.Questions {
			a, ok := answerMap[q.ID.String()]
			if !ok {
				row = append(row, "")
				continue
			}
			var val map[string]interface{}
			json.Unmarshal([]byte(a.Value), &val)

			// Parse options for label lookup
			var options []map[string]interface{}
			json.Unmarshal([]byte(q.Options), &options)

			switch q.Type {
			case "single", "multiple":
				if selected, ok := val["selected"]; ok {
					if arr, ok := selected.([]interface{}); ok {
						var labels []string
						for _, v := range arr {
							idx := int(v.(float64))
							if idx < len(options) {
								if label, ok := options[idx]["label"]; ok {
									labels = append(labels, fmt.Sprintf("%v", label))
								}
							}
						}
						row = append(row, joinStrings(labels, ", "))
					} else {
						row = append(row, "")
					}
				} else {
					row = append(row, "")
				}
			case "text":
				row = append(row, fmt.Sprintf("%v", val["text"]))
			case "rating":
				row = append(row, fmt.Sprintf("%v", val["rating"]))
			default:
				b, _ := json.Marshal(val)
				row = append(row, string(b))
			}
		}
		rows = append(rows, row)
	}

	if format == "xlsx" {
		h.exportExcel(c, survey.Title, headers, rows)
	} else {
		h.exportCSV(c, survey.Title, headers, rows)
	}
}

func joinStrings(ss []string, sep string) string {
	if len(ss) == 0 {
		return ""
	}
	result := ss[0]
	for _, s := range ss[1:] {
		result += sep + s
	}
	return result
}

func (h *StatsHandler) exportCSV(c *gin.Context, title string, headers []string, rows [][]string) {
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.csv", title))

	// BOM for Excel
	buf := &bytes.Buffer{}
	buf.Write([]byte{0xEF, 0xBB, 0xBF})

	w := csv.NewWriter(buf)
	w.Write(headers)
	for _, row := range rows {
		w.Write(row)
	}
	w.Flush()
	c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
}

func (h *StatsHandler) exportExcel(c *gin.Context, title string, headers []string, rows [][]string) {
	f := excelize.NewFile()
	sheet := "原始数据"
	f.SetSheetName("Sheet1", sheet)

	for i, h := range headers {
		cell := fmt.Sprintf("%s1", string(rune('A'+i)))
		f.SetCellValue(sheet, cell, h)
	}
	for i, row := range rows {
		for j, val := range row {
			cell := fmt.Sprintf("%s%d", string(rune('A'+j)), i+2)
			f.SetCellValue(sheet, cell, val)
		}
	}

	// Stats sheet
	statsSheet := "统计汇总"
	f.NewSheet(statsSheet)
	f.SetCellValue(statsSheet, "A1", "总提交数")
	f.SetCellValue(statsSheet, "B1", len(rows))

	// Sort column counts
	if len(headers) > 2 {
		f.SetCellValue(statsSheet, "A3", "题目")
		f.SetCellValue(statsSheet, "B3", "有效回答数")
		for i, h := range headers[2:] {
			f.SetCellValue(statsSheet, fmt.Sprintf("A%d", i+4), h)
			count := 0
			for _, row := range rows {
				if i+2 < len(row) && row[i+2] != "" {
					count++
				}
			}
			f.SetCellValue(statsSheet, fmt.Sprintf("B%d", i+4), count)
		}
	}

	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.xlsx", title))
	f.Write(c.Writer)
}

// Helper to get sorted keys from a map
func sortedKeys(m map[string]int64) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}
