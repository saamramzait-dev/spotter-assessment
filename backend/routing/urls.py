from django.urls import path

from . import views

urlpatterns = [
    path("health/", views.HealthView.as_view()),
    path("places/", views.PlacesView.as_view()),
    path("trips/plan/", views.TripPlanView.as_view()),
    path("weather/corridor/", views.CorridorWeatherView.as_view()),
]
