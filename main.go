package main

import (
	"log"
	"net/http"
	"os"
	"path"
	"strings"
	"time"
)

func main() {
	contact := newContactServer()
	mux := http.NewServeMux()
	mux.HandleFunc("/api/contact", contact.submit)
	mux.HandleFunc("/api/contact/config", contact.publicConfig)
	mux.Handle("/", revalidatePages(http.FileServer(http.Dir("./web"))))
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	server := &http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 40 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 << 10}
	log.Fatal(server.ListenAndServe())
}

// Revalidate documents and executable assets so Play cannot retain an old release.
func revalidatePages(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ext := path.Ext(r.URL.Path)
		if strings.HasSuffix(r.URL.Path, "/") || ext == ".html" || ext == ".js" || ext == ".css" {
			w.Header().Set("Cache-Control", "no-cache, must-revalidate")
		}
		next.ServeHTTP(w, r)
	})
}
