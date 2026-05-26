package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"io"

	"golang.org/x/crypto/argon2"
)

const (
	argonTime    = 2
	argonMemory  = 64 * 1024
	argonThreads = 4
	argonKeyLen  = 32
	saltLen      = 16
)

func GenerateSalt() ([]byte, error) {
	salt := make([]byte, saltLen)
	_, err := rand.Read(salt)
	return salt, err
}

func DeriveKey(pin string, salt []byte) []byte {
	return argon2.IDKey([]byte(pin), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
}

func HashPIN(pin string, salt []byte) string {
	key := DeriveKey(pin, salt)
	hash := sha256.Sum256(key)
	return base64.StdEncoding.EncodeToString(hash[:])
}

func Encrypt(plaintext string, key []byte) (string, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err = io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return base64.StdEncoding.EncodeToString(ciphertext), nil
}

func Decrypt(cipherB64 string, key []byte) (string, error) {
	data, err := base64.StdEncoding.DecodeString(cipherB64)
	if err != nil {
		return "", err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	if len(data) < gcm.NonceSize() {
		return "", errors.New("ciphertext too short")
	}

	nonce, ciphertext := data[:gcm.NonceSize()], data[gcm.NonceSize():]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}

	return string(plaintext), nil
}

// ScorePassword returns 0-100 strength score
func ScorePassword(pwd string) int {
	if len(pwd) == 0 {
		return 0
	}

	score := 0
	hasLower, hasUpper, hasDigit, hasSymbol := false, false, false, false

	for _, c := range pwd {
		switch {
		case c >= 'a' && c <= 'z':
			hasLower = true
		case c >= 'A' && c <= 'Z':
			hasUpper = true
		case c >= '0' && c <= '9':
			hasDigit = true
		default:
			hasSymbol = true
		}
	}

	// Length bonus
	switch {
	case len(pwd) >= 20:
		score += 40
	case len(pwd) >= 16:
		score += 30
	case len(pwd) >= 12:
		score += 20
	case len(pwd) >= 8:
		score += 10
	}

	// Character variety
	if hasLower {
		score += 15
	}
	if hasUpper {
		score += 15
	}
	if hasDigit {
		score += 15
	}
	if hasSymbol {
		score += 15
	}

	if score > 100 {
		score = 100
	}
	return score
}

func GeneratePassword(length int, includeUpper, includeDigits, includeSymbols bool) (string, error) {
	const lower = "abcdefghijklmnopqrstuvwxyz"
	const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
	const digits = "0123456789"
	const symbols = "!@#$%^&*()-_=+[]{}|;:,.<>?"

	charset := lower
	if includeUpper {
		charset += upper
	}
	if includeDigits {
		charset += digits
	}
	if includeSymbols {
		charset += symbols
	}

	result := make([]byte, length)
	for i := range result {
		b := make([]byte, 1)
		for {
			if _, err := rand.Read(b); err != nil {
				return "", err
			}
			if int(b[0]) < len(charset)*int(256/len(charset)) {
				result[i] = charset[int(b[0])%len(charset)]
				break
			}
		}
	}
	return string(result), nil
}
