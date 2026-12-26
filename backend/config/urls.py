from django.urls import path

from trips import views

urlpatterns = [
    path("api/places", views.places),
    path("api/trips", views.trips),
]
handler500 = views.server_error
