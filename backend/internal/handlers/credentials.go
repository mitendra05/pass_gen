package handlers

import (
	"encoding/base64"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/mitendra05/pass_gen/internal/crypto"
	"github.com/mitendra05/pass_gen/internal/database"
	"github.com/mitendra05/pass_gen/internal/models"
)

type CredentialHandler struct{}

type CreateCredentialRequest struct {
	Title    string          `json:"title" binding:"required"`
	Username string          `json:"username"`
	Password string          `json:"password"`
	URL      string          `json:"url"`
	Notes    string          `json:"notes"`
	Category models.Category `json:"category"`
	Favorite bool            `json:"favorite"`
	Tags     string          `json:"tags"`
	PIN      string          `json:"pin" binding:"required"`
}

type UpdateCredentialRequest struct {
	Title    string          `json:"title"`
	Username string          `json:"username"`
	Password string          `json:"password"`
	URL      string          `json:"url"`
	Notes    string          `json:"notes"`
	Category models.Category `json:"category"`
	Favorite *bool           `json:"favorite"`
	Tags     string          `json:"tags"`
	PIN      string          `json:"pin" binding:"required"`
}

func (h *CredentialHandler) getEncryptionKey(c *gin.Context, pin string) ([]byte, error) {
	userID := c.GetString("user_id")
	var user models.User
	if err := database.DB.First(&user, "id = ?", userID).Error; err != nil {
		return nil, err
	}
	salt, err := base64.StdEncoding.DecodeString(user.Salt)
	if err != nil {
		return nil, err
	}

	if crypto.HashPIN(pin, salt) != user.PINHash {
		return nil, gin.Error{Err: gin.Error{}.Err, Type: gin.ErrorTypePublic}
	}

	return crypto.DeriveKey(pin, salt), nil
}

func (h *CredentialHandler) List(c *gin.Context) {
	userID := c.GetString("user_id")
	category := c.Query("category")
	search := c.Query("search")
	favOnly := c.Query("favorite") == "true"

	query := database.DB.Where("user_id = ?", userID)
	if category != "" {
		query = query.Where("category = ?", category)
	}
	if favOnly {
		query = query.Where("favorite = ?", true)
	}
	if search != "" {
		like := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(title) LIKE ? OR LOWER(username) LIKE ? OR LOWER(url) LIKE ?", like, like, like)
	}

	var creds []models.Credential
	query.Order("updated_at DESC").Find(&creds)

	responses := make([]models.CredentialResponse, len(creds))
	for i, cred := range creds {
		responses[i] = credToResponse(cred, "")
	}

	c.JSON(http.StatusOK, gin.H{"credentials": responses, "total": len(responses)})
}

func (h *CredentialHandler) GetByURL(c *gin.Context) {
	userID := c.GetString("user_id")
	url := c.Query("url")
	if url == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "url required"})
		return
	}

	domain := extractDomain(url)
	var creds []models.Credential
	database.DB.Where("user_id = ? AND (url LIKE ? OR url LIKE ?)", userID,
		"%"+domain+"%", domain+"%").Find(&creds)

	responses := make([]models.CredentialResponse, len(creds))
	for i, cred := range creds {
		responses[i] = credToResponse(cred, "")
	}

	c.JSON(http.StatusOK, gin.H{"credentials": responses})
}

func (h *CredentialHandler) Create(c *gin.Context) {
	userID := c.GetString("user_id")
	var req CreateCredentialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	key, err := h.getEncryptionKey(c, req.PIN)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid PIN"})
		return
	}

	encPwd, err := crypto.Encrypt(req.Password, key)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "encryption failed"})
		return
	}

	cred := models.Credential{
		UserID:           userID,
		Title:            req.Title,
		Username:         req.Username,
		EncryptedPwd:     encPwd,
		URL:              req.URL,
		Notes:            req.Notes,
		Category:         req.Category,
		Favorite:         req.Favorite,
		Tags:             req.Tags,
		PasswordStrength: crypto.ScorePassword(req.Password),
	}
	if cred.Category == "" {
		cred.Category = models.CategoryPassword
	}

	if err := database.DB.Create(&cred).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save credential"})
		return
	}

	c.JSON(http.StatusCreated, credToResponse(cred, ""))
}

func (h *CredentialHandler) Get(c *gin.Context) {
	userID := c.GetString("user_id")
	id := c.Param("id")
	pin := c.Query("pin")

	var cred models.Credential
	if err := database.DB.Where("id = ? AND user_id = ?", id, userID).First(&cred).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "credential not found"})
		return
	}

	now := time.Now()
	database.DB.Model(&cred).Update("last_used_at", now)

	var decryptedPwd string
	if pin != "" {
		key, err := h.getEncryptionKey(c, pin)
		if err == nil {
			decryptedPwd, _ = crypto.Decrypt(cred.EncryptedPwd, key)
		}
	}

	c.JSON(http.StatusOK, credToResponse(cred, decryptedPwd))
}

func (h *CredentialHandler) Update(c *gin.Context) {
	userID := c.GetString("user_id")
	id := c.Param("id")
	var req UpdateCredentialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	key, err := h.getEncryptionKey(c, req.PIN)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid PIN"})
		return
	}

	var cred models.Credential
	if err := database.DB.Where("id = ? AND user_id = ?", id, userID).First(&cred).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "credential not found"})
		return
	}

	if req.Title != "" {
		cred.Title = req.Title
	}
	if req.Username != "" {
		cred.Username = req.Username
	}
	if req.URL != "" {
		cred.URL = req.URL
	}
	if req.Notes != "" {
		cred.Notes = req.Notes
	}
	if req.Category != "" {
		cred.Category = req.Category
	}
	if req.Favorite != nil {
		cred.Favorite = *req.Favorite
	}
	if req.Tags != "" {
		cred.Tags = req.Tags
	}
	if req.Password != "" {
		encPwd, err := crypto.Encrypt(req.Password, key)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "encryption failed"})
			return
		}
		cred.EncryptedPwd = encPwd
		cred.PasswordStrength = crypto.ScorePassword(req.Password)
	}

	database.DB.Save(&cred)
	c.JSON(http.StatusOK, credToResponse(cred, ""))
}

func (h *CredentialHandler) Delete(c *gin.Context) {
	userID := c.GetString("user_id")
	id := c.Param("id")

	result := database.DB.Where("id = ? AND user_id = ?", id, userID).Delete(&models.Credential{})
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "credential not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "deleted"})
}

func (h *CredentialHandler) GeneratePassword(c *gin.Context) {
	length := 20
	var req struct {
		Length  int  `json:"length"`
		Upper   bool `json:"upper"`
		Digits  bool `json:"digits"`
		Symbols bool `json:"symbols"`
	}
	req.Length = 20
	req.Upper = true
	req.Digits = true
	req.Symbols = true

	c.ShouldBindJSON(&req)
	if req.Length > 0 {
		length = req.Length
	}

	pwd, err := crypto.GeneratePassword(length, req.Upper, req.Digits, req.Symbols)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"password": pwd,
		"strength": crypto.ScorePassword(pwd),
	})
}

func credToResponse(cred models.Credential, decryptedPwd string) models.CredentialResponse {
	return models.CredentialResponse{
		ID:               cred.ID,
		UserID:           cred.UserID,
		Title:            cred.Title,
		Username:         cred.Username,
		Password:         decryptedPwd,
		URL:              cred.URL,
		Notes:            cred.Notes,
		Category:         cred.Category,
		FaviconURL:       cred.FaviconURL,
		Favorite:         cred.Favorite,
		PasswordStrength: cred.PasswordStrength,
		Tags:             cred.Tags,
		LastUsedAt:       cred.LastUsedAt,
		CreatedAt:        cred.CreatedAt,
		UpdatedAt:        cred.UpdatedAt,
	}
}

func extractDomain(rawURL string) string {
	url := strings.TrimPrefix(rawURL, "https://")
	url = strings.TrimPrefix(url, "http://")
	url = strings.TrimPrefix(url, "www.")
	parts := strings.Split(url, "/")
	return parts[0]
}
