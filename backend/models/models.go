package models

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type JSONB json.RawMessage

func (j JSONB) Value() (interface{}, error) {
	if len(j) == 0 {
		return "{}", nil
	}
	return string(j), nil
}

func (j *JSONB) Scan(value interface{}) error {
	if value == nil {
		*j = JSONB("{}")
		return nil
	}
	switch v := value.(type) {
	case []byte:
		*j = JSONB(v)
	case string:
		*j = JSONB(v)
	}
	return nil
}

func (j JSONB) MarshalJSON() ([]byte, error) {
	if len(j) == 0 {
		return []byte("{}"), nil
	}
	return []byte(j), nil
}

func (j *JSONB) UnmarshalJSON(data []byte) error {
	*j = JSONB(data)
	return nil
}

func (j JSONB) GormDataType() string {
	return "jsonb"
}

type User struct {
	ID         uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	Username   string    `gorm:"uniqueIndex;size:64;not null" json:"username"`
	Email      string    `gorm:"size:255" json:"email"`
	Password   string    `gorm:"size:255" json:"-"`
	AuthSource string    `gorm:"size:16;not null;default:'local'" json:"auth_source"`
	Role       string    `gorm:"size:16;not null;default:'user'" json:"role"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

type Survey struct {
	ID          uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	Title       string     `gorm:"size:255;not null" json:"title"`
	Description string     `gorm:"type:text" json:"description"`
	CreatorID   uuid.UUID  `gorm:"type:uuid" json:"creator_id"`
	Creator     *User      `gorm:"foreignKey:CreatorID" json:"creator,omitempty"`
	Status      string     `gorm:"size:16;not null;default:'draft'" json:"status"`
	Settings    JSONB      `gorm:"type:jsonb;default:'{}'" json:"settings"`
	Questions   []Question `gorm:"foreignKey:SurveyID" json:"questions,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

type Question struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	SurveyID    uuid.UUID `gorm:"type:uuid;index" json:"survey_id"`
	Type        string    `gorm:"size:16;not null" json:"type"`
	Title       string    `gorm:"type:text;not null" json:"title"`
	Description string    `gorm:"type:text" json:"description"`
	Options     JSONB     `gorm:"type:jsonb" json:"options"`
	Settings    JSONB     `gorm:"type:jsonb;default:'{}'" json:"settings"`
	SortOrder   int       `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt   time.Time `json:"created_at"`
}

type Response struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	SurveyID    uuid.UUID `gorm:"type:uuid;index" json:"survey_id"`
	UserID      *uuid.UUID `gorm:"type:uuid" json:"user_id"`
	User        *User     `gorm:"foreignKey:UserID" json:"user,omitempty"`
	IPAddress   string    `gorm:"size:45" json:"ip_address"`
	Answers     []Answer  `gorm:"foreignKey:ResponseID" json:"answers,omitempty"`
	SubmittedAt time.Time `gorm:"default:now()" json:"submitted_at"`
}

type Answer struct {
	ID         uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	ResponseID uuid.UUID `gorm:"type:uuid;index" json:"response_id"`
	QuestionID uuid.UUID `gorm:"type:uuid;index" json:"question_id"`
	Value      JSONB     `gorm:"type:jsonb;not null" json:"value"`
}

func AutoMigrate(db *gorm.DB) error {
	return db.AutoMigrate(&User{}, &Survey{}, &Question{}, &Response{}, &Answer{})
}
