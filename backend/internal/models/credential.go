package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type Category string

const (
	CategoryPassword Category = "password"
	CategoryCard     Category = "card"
	CategoryNote     Category = "note"
	CategoryWifi     Category = "wifi"
)

type Credential struct {
	ID               string    `gorm:"primaryKey" json:"id"`
	UserID           string    `gorm:"index;not null" json:"user_id"`
	Title            string    `gorm:"not null" json:"title"`
	Username         string    `json:"username"`
	EncryptedPwd     string    `json:"-"`
	URL              string    `json:"url"`
	Notes            string    `json:"notes"`
	Category         Category  `gorm:"default:password" json:"category"`
	FaviconURL       string    `json:"favicon_url"`
	Favorite         bool      `gorm:"default:false" json:"favorite"`
	PasswordStrength int       `json:"password_strength"`
	Tags             string    `json:"tags"`
	LastUsedAt       *time.Time `json:"last_used_at"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type CredentialResponse struct {
	ID               string     `json:"id"`
	UserID           string     `json:"user_id"`
	Title            string     `json:"title"`
	Username         string     `json:"username"`
	Password         string     `json:"password,omitempty"`
	URL              string     `json:"url"`
	Notes            string     `json:"notes"`
	Category         Category   `json:"category"`
	FaviconURL       string     `json:"favicon_url"`
	Favorite         bool       `json:"favorite"`
	PasswordStrength int        `json:"password_strength"`
	Tags             string     `json:"tags"`
	LastUsedAt       *time.Time `json:"last_used_at"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

func (c *Credential) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}
