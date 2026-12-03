package main
import("net/http";"net/http/httptest";"testing")
func TestPageRevalidation(t *testing.T){
 handler:=revalidatePages(http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){w.WriteHeader(200)}))
 for _,p:=range []string{"/","/games/synthesia/","/games/synthesia/index.html","/games/synthesia/game.js","/games/synthesia/menu.css"}{r:=httptest.NewRecorder();handler.ServeHTTP(r,httptest.NewRequest("GET",p,nil));if r.Header().Get("Cache-Control")!="no-cache, must-revalidate"{t.Fatal(p)}}
}
