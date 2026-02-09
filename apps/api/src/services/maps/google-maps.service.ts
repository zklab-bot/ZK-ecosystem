import {
  Client,
  PlaceType1,
  PlacesNearbyRanking,
} from '@googlemaps/google-maps-services-js';
import { logger } from '../../core/logger';

interface PlaceResult {
  placeId: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  rating?: number;
  totalRatings?: number;
  types: string[];
  phone?: string;
  website?: string;
  businessStatus?: string;
}

interface SearchOptions {
  query: string;
  location: string;
  radius?: number;
  type?: string;
  maxResults?: number;
}

export class GoogleMapsService {
  private client: Client;
  private apiKey: string;

  constructor() {
    this.client = new Client({});
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY || '';

    if (!this.apiKey) {
      logger.warn('GOOGLE_MAPS_API_KEY not set');
    }
  }

  async searchPlaces(options: SearchOptions): Promise<PlaceResult[]> {
    const { query, location, radius = 5000, type, maxResults = 60 } = options;
    const results: PlaceResult[] = [];

    try {
      // First, geocode the location string to coordinates
      const geocodeResponse = await this.client.geocode({
        params: {
          address: location,
          key: this.apiKey,
        },
      });

      if (!geocodeResponse.data.results.length) {
        logger.warn('Location not found', { location });
        return [];
      }

      const { lat, lng } = geocodeResponse.data.results[0].geometry.location;

      // Search nearby places
      let pageToken: string | undefined;
      let page = 0;

      do {
        const response = await this.client.placesNearby({
          params: {
            location: { lat, lng },
            radius,
            keyword: query,
            ...(type && { type: type as PlaceType1 }),
            ...(pageToken && { pagetoken: pageToken }),
            key: this.apiKey,
          },
        });

        for (const place of response.data.results) {
          if (results.length >= maxResults) break;

          results.push({
            placeId: place.place_id!,
            name: place.name!,
            address: place.vicinity || '',
            location: {
              lat: place.geometry!.location.lat,
              lng: place.geometry!.location.lng,
            },
            rating: place.rating,
            totalRatings: place.user_ratings_total,
            types: place.types || [],
            businessStatus: place.business_status,
          });
        }

        pageToken = response.data.next_page_token;
        page++;

        // Google requires a short delay before using next_page_token
        if (pageToken && results.length < maxResults) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      } while (pageToken && results.length < maxResults && page < 3);

      logger.info('Places search completed', {
        query,
        location,
        resultsCount: results.length,
      });

      return results;
    } catch (error) {
      logger.error('Google Maps search failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
        location,
      });
      throw error;
    }
  }

  async getPlaceDetails(placeId: string): Promise<PlaceResult & { phone?: string; website?: string }> {
    try {
      const response = await this.client.placeDetails({
        params: {
          place_id: placeId,
          fields: [
            'name',
            'formatted_address',
            'formatted_phone_number',
            'website',
            'rating',
            'user_ratings_total',
            'geometry',
            'types',
            'business_status',
            'opening_hours',
          ],
          key: this.apiKey,
        },
      });

      const place = response.data.result;

      return {
        placeId,
        name: place.name || '',
        address: place.formatted_address || '',
        location: {
          lat: place.geometry?.location.lat || 0,
          lng: place.geometry?.location.lng || 0,
        },
        rating: place.rating,
        totalRatings: place.user_ratings_total,
        types: place.types || [],
        phone: place.formatted_phone_number,
        website: place.website,
        businessStatus: place.business_status,
      };
    } catch (error) {
      logger.error('Place details fetch failed', {
        placeId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  async geocode(address: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const response = await this.client.geocode({
        params: { address, key: this.apiKey },
      });

      if (!response.data.results.length) return null;

      return response.data.results[0].geometry.location;
    } catch (error) {
      logger.error('Geocoding failed', {
        address,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }
}

export const googleMapsService = new GoogleMapsService();
