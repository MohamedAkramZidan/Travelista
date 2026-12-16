package services

import (
	"errors"
	"net/http"
)

// Error is an application error with a HTTP status and stable error code.
// Handlers translate it into the shared response envelope.
type Error struct {
	Status  int
	Code    string
	Message string
}

func (e *Error) Error() string { return e.Message }

func newError(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

func notFoundError(code, message string) *Error {
	return newError(http.StatusNotFound, code, message)
}

func conflictError(code, message string) *Error {
	return newError(http.StatusConflict, code, message)
}

func unprocessableError(code, message string) *Error {
	return newError(http.StatusUnprocessableEntity, code, message)
}

func internalError(message string) *Error {
	return newError(http.StatusInternalServerError, "internal_error", message)
}

// Sentinel errors that do not carry an HTTP contract of their own. Handlers
// map them to the exact response shape each endpoint exposes.
var (
	ErrSignInAfterRegistration = errors.New("account created but signing in failed")
	ErrUnusableToken           = errors.New("identity provider returned an unusable token")
	ErrUserSync                = errors.New("could not synchronise the user profile")
	ErrProfileUpdate           = errors.New("profile update failed")
	ErrProfileReload           = errors.New("profile reload failed")
)
