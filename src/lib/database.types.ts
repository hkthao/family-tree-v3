export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          body: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_public: boolean
          level: Database["public"]["Enums"]["announcement_level"]
          published_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          level?: Database["public"]["Enums"]["announcement_level"]
          published_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          level?: Database["public"]["Enums"]["announcement_level"]
          published_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_token_clans: {
        Row: {
          clan_id: string
          token_id: string
        }
        Insert: {
          clan_id: string
          token_id: string
        }
        Update: {
          clan_id?: string
          token_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_token_clans_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_token_clans_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "api_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      api_tokens: {
        Row: {
          clan_id: string | null
          created_at: string
          expires_at: string
          id: string
          last_used_at: string | null
          name: string
          oauth_client_id: string | null
          revoked_at: string | null
          scope: string
          token_hash: string
          token_prefix: string
          user_id: string
        }
        Insert: {
          clan_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          last_used_at?: string | null
          name: string
          oauth_client_id?: string | null
          revoked_at?: string | null
          scope?: string
          token_hash: string
          token_prefix: string
          user_id: string
        }
        Update: {
          clan_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          name?: string
          oauth_client_id?: string | null
          revoked_at?: string | null
          scope?: string
          token_hash?: string
          token_prefix?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_tokens_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_tokens_oauth_client_id_fkey"
            columns: ["oauth_client_id"]
            isOneToOne: false
            referencedRelation: "oauth_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          changed_at: string
          changed_by: string | null
          clan_id: string
          entity_id: string
          entity_type: string
          id: string
        }
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          changed_at?: string
          changed_by?: string | null
          clan_id: string
          entity_id: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          changed_at?: string
          changed_by?: string | null
          clan_id?: string
          entity_id?: string
          entity_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          ancestral_house: string | null
          clan_id: string
          created_at: string
          deleted_at: string | null
          head_person_id: string | null
          id: string
          name: string
          notes: string | null
        }
        Insert: {
          ancestral_house?: string | null
          clan_id: string
          created_at?: string
          deleted_at?: string | null
          head_person_id?: string | null
          id?: string
          name: string
          notes?: string | null
        }
        Update: {
          ancestral_house?: string | null
          clan_id?: string
          created_at?: string
          deleted_at?: string | null
          head_person_id?: string | null
          id?: string
          name?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "branches_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branches_head_person_fk"
            columns: ["head_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branches_head_person_fk"
            columns: ["head_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_app_tokens: {
        Row: {
          clan_id: string
          created_at: string
          expires_at: string
          id: string
          last_used_at: string | null
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_app_tokens_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_feeds: {
        Row: {
          clan_id: string
          created_at: string
          id: string
          last_fetched_at: string | null
          token: string
          user_id: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          id?: string
          last_fetched_at?: string | null
          token: string
          user_id: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          id?: string
          last_fetched_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_feeds_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      card_shares: {
        Row: {
          clan_id: string
          created_at: string
          created_by: string
          design: Json | null
          expires_at: string
          from_name: string | null
          id: string
          image_path: string
          kind: string
          last_viewed_at: string | null
          message: string | null
          og_image_path: string | null
          person_id: string | null
          subtitle: string | null
          title: string
          to_name: string | null
          to_person_id: string | null
          token: string
          view_count: number
        }
        Insert: {
          clan_id: string
          created_at?: string
          created_by: string
          design?: Json | null
          expires_at: string
          from_name?: string | null
          id?: string
          image_path: string
          kind?: string
          last_viewed_at?: string | null
          message?: string | null
          og_image_path?: string | null
          person_id?: string | null
          subtitle?: string | null
          title: string
          to_name?: string | null
          to_person_id?: string | null
          token: string
          view_count?: number
        }
        Update: {
          clan_id?: string
          created_at?: string
          created_by?: string
          design?: Json | null
          expires_at?: string
          from_name?: string | null
          id?: string
          image_path?: string
          kind?: string
          last_viewed_at?: string | null
          message?: string | null
          og_image_path?: string | null
          person_id?: string | null
          subtitle?: string | null
          title?: string
          to_name?: string | null
          to_person_id?: string | null
          token?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "card_shares_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_shares_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_shares_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_shares_to_person_id_fkey"
            columns: ["to_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_shares_to_person_id_fkey"
            columns: ["to_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      cemeteries: {
        Row: {
          address: string | null
          clan_id: string
          created_at: string
          deleted_at: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          notes: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          clan_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          clan_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cemeteries_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_book_texts: {
        Row: {
          ancestor_anniversary: string | null
          ancestral_hall: string | null
          chief_name: string | null
          clan_id: string
          compiled_year: string | null
          compilers: string | null
          contact: string | null
          ngoai_pha: string | null
          origin_place: string | null
          phaky: string | null
          phu_khao: string | null
          place_line: string | null
          preface: string | null
          updated_at: string
        }
        Insert: {
          ancestor_anniversary?: string | null
          ancestral_hall?: string | null
          chief_name?: string | null
          clan_id: string
          compiled_year?: string | null
          compilers?: string | null
          contact?: string | null
          ngoai_pha?: string | null
          origin_place?: string | null
          phaky?: string | null
          phu_khao?: string | null
          place_line?: string | null
          preface?: string | null
          updated_at?: string
        }
        Update: {
          ancestor_anniversary?: string | null
          ancestral_hall?: string | null
          chief_name?: string | null
          clan_id?: string
          compiled_year?: string | null
          compilers?: string | null
          contact?: string | null
          ngoai_pha?: string | null
          origin_place?: string | null
          phaky?: string | null
          phu_khao?: string | null
          place_line?: string | null
          preface?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_book_texts_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: true
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_invites: {
        Row: {
          clan_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          is_revoked: boolean
          role: string
          token: string
          use_count: number
        }
        Insert: {
          clan_id: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          is_revoked?: boolean
          role: string
          token: string
          use_count?: number
        }
        Update: {
          clan_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          is_revoked?: boolean
          role?: string
          token?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "clan_invites_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_members: {
        Row: {
          clan_id: string
          created_at: string
          id: string
          invited_by: string | null
          role: string
          self_person_id: string | null
          self_person_verified: boolean
          user_id: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          role: string
          self_person_id?: string | null
          self_person_verified?: boolean
          user_id: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          self_person_id?: string | null
          self_person_verified?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_members_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_members_self_person_id_fkey"
            columns: ["self_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_members_self_person_id_fkey"
            columns: ["self_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_mosaic_tiles: {
        Row: {
          caption: string | null
          clan_id: string
          created_at: string
          id: string
          mosaic_id: string
          person_id: string | null
          photo_path: string
          position: number
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          caption?: string | null
          clan_id: string
          created_at?: string
          id?: string
          mosaic_id: string
          person_id?: string | null
          photo_path: string
          position?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          caption?: string | null
          clan_id?: string
          created_at?: string
          id?: string
          mosaic_id?: string
          person_id?: string | null
          photo_path?: string
          position?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clan_mosaic_tiles_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_mosaic_tiles_mosaic_id_fkey"
            columns: ["mosaic_id"]
            isOneToOne: false
            referencedRelation: "clan_mosaics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_mosaic_tiles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_mosaic_tiles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_mosaics: {
        Row: {
          clan_id: string
          cols: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          max_per_member: number
          show_on_dashboard: boolean
          slots: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          clan_id: string
          cols?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          max_per_member?: number
          show_on_dashboard?: boolean
          slots?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          clan_id?: string
          cols?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          max_per_member?: number
          show_on_dashboard?: boolean
          slots?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_mosaics_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_post_audit: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: number
          new_status: Database["public"]["Enums"]["clan_post_status"] | null
          note: string | null
          old_status: Database["public"]["Enums"]["clan_post_status"] | null
          post_id: string
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: number
          new_status?: Database["public"]["Enums"]["clan_post_status"] | null
          note?: string | null
          old_status?: Database["public"]["Enums"]["clan_post_status"] | null
          post_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: number
          new_status?: Database["public"]["Enums"]["clan_post_status"] | null
          note?: string | null
          old_status?: Database["public"]["Enums"]["clan_post_status"] | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_post_audit_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "clan_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_post_comments: {
        Row: {
          author_id: string
          body: string
          clan_id: string
          created_at: string
          id: string
          post_id: string
          status: Database["public"]["Enums"]["clan_comment_status"]
        }
        Insert: {
          author_id: string
          body: string
          clan_id: string
          created_at?: string
          id?: string
          post_id: string
          status?: Database["public"]["Enums"]["clan_comment_status"]
        }
        Update: {
          author_id?: string
          body?: string
          clan_id?: string
          created_at?: string
          id?: string
          post_id?: string
          status?: Database["public"]["Enums"]["clan_comment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "clan_post_comments_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "clan_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_posts: {
        Row: {
          author_id: string
          body: string
          clan_id: string
          created_at: string
          event_date: string | null
          event_id: string | null
          id: string
          person_id: string | null
          pinned: boolean
          status: Database["public"]["Enums"]["clan_post_status"]
          title: string | null
          type: Database["public"]["Enums"]["clan_post_type"]
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          clan_id: string
          created_at?: string
          event_date?: string | null
          event_id?: string | null
          id?: string
          person_id?: string | null
          pinned?: boolean
          status?: Database["public"]["Enums"]["clan_post_status"]
          title?: string | null
          type?: Database["public"]["Enums"]["clan_post_type"]
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          clan_id?: string
          created_at?: string
          event_date?: string | null
          event_id?: string | null
          id?: string
          person_id?: string | null
          pinned?: boolean
          status?: Database["public"]["Enums"]["clan_post_status"]
          title?: string | null
          type?: Database["public"]["Enums"]["clan_post_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_posts_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_posts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_posts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_posts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_public_consent_log: {
        Row: {
          at: string
          clan_id: string
          id: number
          public_show_tree: boolean
          share_sections: string[]
          share_show_living: boolean
          user_id: string | null
          visibility: string
        }
        Insert: {
          at?: string
          clan_id: string
          id?: never
          public_show_tree: boolean
          share_sections: string[]
          share_show_living: boolean
          user_id?: string | null
          visibility: string
        }
        Update: {
          at?: string
          clan_id?: string
          id?: never
          public_show_tree?: boolean
          share_sections?: string[]
          share_show_living?: boolean
          user_id?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "clan_public_consent_log_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_timeline_milestones: {
        Row: {
          body: string | null
          clan_id: string
          context_body: string | null
          context_title: string | null
          created_at: string
          created_by: string | null
          era: string | null
          icon_key: string | null
          id: string
          image_url: string | null
          on_clan: boolean
          person_id: string | null
          photo_person_id: string | null
          sort_order: number
          source_key: string | null
          title: string
          updated_at: string
          year: number
        }
        Insert: {
          body?: string | null
          clan_id: string
          context_body?: string | null
          context_title?: string | null
          created_at?: string
          created_by?: string | null
          era?: string | null
          icon_key?: string | null
          id?: string
          image_url?: string | null
          on_clan?: boolean
          person_id?: string | null
          photo_person_id?: string | null
          sort_order?: number
          source_key?: string | null
          title: string
          updated_at?: string
          year: number
        }
        Update: {
          body?: string | null
          clan_id?: string
          context_body?: string | null
          context_title?: string | null
          created_at?: string
          created_by?: string | null
          era?: string | null
          icon_key?: string | null
          id?: string
          image_url?: string | null
          on_clan?: boolean
          person_id?: string | null
          photo_person_id?: string | null
          sort_order?: number
          source_key?: string | null
          title?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "clan_timeline_milestones_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_timeline_milestones_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_timeline_milestones_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_timeline_milestones_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_timeline_milestones_photo_person_id_fkey"
            columns: ["photo_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clan_timeline_milestones_photo_person_id_fkey"
            columns: ["photo_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      clan_visit_daily: {
        Row: {
          clan_id: string
          day: string
          source: string
          visits: number
        }
        Insert: {
          clan_id: string
          day: string
          source: string
          visits?: number
        }
        Update: {
          clan_id?: string
          day?: string
          source?: string
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "clan_visit_daily_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      clans: {
        Row: {
          avatar_frame: string | null
          created_at: string
          data_version: number
          description: string | null
          disabled_features: string[]
          display_death_details: boolean
          display_living_full_dob: boolean
          external_key: string | null
          generation_offset: number
          hide_living_for_nonmembers: boolean
          hide_photos_in_share: boolean
          historical_category: string | null
          id: string
          kind: string
          max_memory_rooms: number
          max_persons: number
          max_users: number
          memory_moderation: string
          name: string
          name_unaccent: string | null
          owner_id: string | null
          person_count: number
          public_show_events: boolean
          public_show_graves: boolean
          public_show_heritage: boolean
          public_show_tree: boolean
          quality_detail: Json | null
          quality_score: number
          quality_scored_at: string | null
          season_theme: string
          share_og_path: string | null
          share_og_style: string | null
          share_og_updated_at: string | null
          share_sections: string[]
          share_show_living: boolean
          theme_background: string | null
          theme_id: string | null
          theme_mode: string
          tree_default_depth: number
          updated_at: string
          visibility: string
        }
        Insert: {
          avatar_frame?: string | null
          created_at?: string
          data_version?: number
          description?: string | null
          disabled_features?: string[]
          display_death_details?: boolean
          display_living_full_dob?: boolean
          external_key?: string | null
          generation_offset?: number
          hide_living_for_nonmembers?: boolean
          hide_photos_in_share?: boolean
          historical_category?: string | null
          id?: string
          kind?: string
          max_memory_rooms?: number
          max_persons?: number
          max_users?: number
          memory_moderation?: string
          name: string
          name_unaccent?: string | null
          owner_id?: string | null
          person_count?: number
          public_show_events?: boolean
          public_show_graves?: boolean
          public_show_heritage?: boolean
          public_show_tree?: boolean
          quality_detail?: Json | null
          quality_score?: number
          quality_scored_at?: string | null
          season_theme?: string
          share_og_path?: string | null
          share_og_style?: string | null
          share_og_updated_at?: string | null
          share_sections?: string[]
          share_show_living?: boolean
          theme_background?: string | null
          theme_id?: string | null
          theme_mode?: string
          tree_default_depth?: number
          updated_at?: string
          visibility?: string
        }
        Update: {
          avatar_frame?: string | null
          created_at?: string
          data_version?: number
          description?: string | null
          disabled_features?: string[]
          display_death_details?: boolean
          display_living_full_dob?: boolean
          external_key?: string | null
          generation_offset?: number
          hide_living_for_nonmembers?: boolean
          hide_photos_in_share?: boolean
          historical_category?: string | null
          id?: string
          kind?: string
          max_memory_rooms?: number
          max_persons?: number
          max_users?: number
          memory_moderation?: string
          name?: string
          name_unaccent?: string | null
          owner_id?: string | null
          person_count?: number
          public_show_events?: boolean
          public_show_graves?: boolean
          public_show_heritage?: boolean
          public_show_tree?: boolean
          quality_detail?: Json | null
          quality_score?: number
          quality_scored_at?: string | null
          season_theme?: string
          share_og_path?: string | null
          share_og_style?: string | null
          share_og_updated_at?: string | null
          share_sections?: string[]
          share_show_living?: boolean
          theme_background?: string | null
          theme_id?: string | null
          theme_mode?: string
          tree_default_depth?: number
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "clans_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clans_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "themes"
            referencedColumns: ["id"]
          },
        ]
      }
      community_claim_attempts: {
        Row: {
          at: string
          id: number
          user_id: string
        }
        Insert: {
          at?: string
          id?: never
          user_id: string
        }
        Update: {
          at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      community_claim_codes: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string
          expires_at: string
          person_id: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code_hash: string
          created_at?: string
          created_by: string
          expires_at: string
          person_id: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          person_id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_claim_codes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_clan_import_settings: {
        Row: {
          abbreviate_name: boolean
          clan_id: string
          hide_birth_place: boolean
          hide_birth_year: boolean
          include_living: boolean
        }
        Insert: {
          abbreviate_name?: boolean
          clan_id: string
          hide_birth_place?: boolean
          hide_birth_year?: boolean
          include_living?: boolean
        }
        Update: {
          abbreviate_name?: boolean
          clan_id?: string
          hide_birth_place?: boolean
          hide_birth_year?: boolean
          include_living?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "community_clan_import_settings_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: true
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      community_comment_reports: {
        Row: {
          comment_id: number
          created_at: string
          id: number
          note: string | null
          reason: string
          reporter: string
          weight: number
        }
        Insert: {
          comment_id: number
          created_at?: string
          id?: never
          note?: string | null
          reason: string
          reporter: string
          weight: number
        }
        Update: {
          comment_id?: number
          created_at?: string
          id?: never
          note?: string | null
          reason?: string
          reporter?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      community_comments: {
        Row: {
          author: string
          body: string
          created_at: string
          deleted_at: string | null
          hidden_at: string | null
          hidden_reason: string | null
          id: number
          parent_id: number | null
          person_id: string
        }
        Insert: {
          author: string
          body: string
          created_at?: string
          deleted_at?: string | null
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: never
          parent_id?: number | null
          person_id: string
        }
        Update: {
          author?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: never
          parent_id?: number | null
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_descent_claims: {
        Row: {
          ancestor_id: string
          claimed_by: string | null
          clan_id: string
          evidence: string
          gap: number | null
        }
        Insert: {
          ancestor_id: string
          claimed_by?: string | null
          clan_id: string
          evidence: string
          gap?: number | null
        }
        Update: {
          ancestor_id?: string
          claimed_by?: string | null
          clan_id?: string
          evidence?: string
          gap?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "community_descent_claims_ancestor_id_fkey"
            columns: ["ancestor_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_descent_claims_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: true
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      community_edits: {
        Row: {
          action: string
          at: string
          by_user: string
          field: string | null
          id: number
          new_value: Json | null
          old_value: Json | null
          person_id: string
          reason: string | null
          reverts: number | null
        }
        Insert: {
          action: string
          at?: string
          by_user: string
          field?: string | null
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          person_id: string
          reason?: string | null
          reverts?: number | null
        }
        Update: {
          action?: string
          at?: string
          by_user?: string
          field?: string | null
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          person_id?: string
          reason?: string | null
          reverts?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "community_edits_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_edits_reverts_fkey"
            columns: ["reverts"]
            isOneToOne: false
            referencedRelation: "community_edits"
            referencedColumns: ["id"]
          },
        ]
      }
      community_guest_rate: {
        Row: {
          bucket: string
          minute: string
          n: number
        }
        Insert: {
          bucket: string
          minute: string
          n?: number
        }
        Update: {
          bucket?: string
          minute?: string
          n?: number
        }
        Relationships: []
      }
      community_link_proposals: {
        Row: {
          a_id: string
          b_id: string
          created_at: string
          id: number
          kind: string
          note: string | null
          proposer: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        Insert: {
          a_id: string
          b_id: string
          created_at?: string
          id?: never
          kind: string
          note?: string | null
          proposer: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          a_id?: string
          b_id?: string
          created_at?: string
          id?: never
          kind?: string
          note?: string | null
          proposer?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_link_proposals_a_id_fkey"
            columns: ["a_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_link_proposals_b_id_fkey"
            columns: ["b_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_living_consent_log: {
        Row: {
          at: string
          clan_id: string
          id: number
          include_living: boolean
          user_id: string | null
        }
        Insert: {
          at?: string
          clan_id: string
          id?: never
          include_living: boolean
          user_id?: string | null
        }
        Update: {
          at?: string
          clan_id?: string
          id?: never
          include_living?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_living_consent_log_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          allowed: boolean
          created_at: string
          display_name: string | null
          public_id: string
          restricted_reason: string | null
          restricted_until: string | null
          rules_accepted_at: string | null
          tier: string
          user_id: string
        }
        Insert: {
          allowed?: boolean
          created_at?: string
          display_name?: string | null
          public_id?: string
          restricted_reason?: string | null
          restricted_until?: string | null
          rules_accepted_at?: string | null
          tier?: string
          user_id: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          display_name?: string | null
          public_id?: string
          restricted_reason?: string | null
          restricted_until?: string | null
          rules_accepted_at?: string | null
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      community_merges: {
        Row: {
          at: string
          by_user: string
          dup_id: string
          id: number
          keep_id: string
          reason: string | null
          snapshot: Json
          undone_at: string | null
          undone_by: string | null
        }
        Insert: {
          at?: string
          by_user: string
          dup_id: string
          id?: never
          keep_id: string
          reason?: string | null
          snapshot: Json
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          at?: string
          by_user?: string
          dup_id?: string
          id?: never
          keep_id?: string
          reason?: string | null
          snapshot?: Json
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_merges_dup_id_fkey"
            columns: ["dup_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_merges_keep_id_fkey"
            columns: ["keep_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_meta: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      community_notifications: {
        Row: {
          actor: string | null
          comment_id: number | null
          created_at: string
          id: number
          kind: string
          person_id: string | null
          read_at: string | null
          user_id: string
        }
        Insert: {
          actor?: string | null
          comment_id?: number | null
          created_at?: string
          id?: never
          kind: string
          person_id?: string | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          actor?: string | null
          comment_id?: number | null
          created_at?: string
          id?: never
          kind?: string
          person_id?: string | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_notifications_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_parent_links: {
        Row: {
          child_id: string
          created_at: string
          created_by: string
          parent_id: string
          role: string
        }
        Insert: {
          child_id: string
          created_at?: string
          created_by: string
          parent_id: string
          role: string
        }
        Update: {
          child_id?: string
          created_at?: string
          created_by?: string
          parent_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_parent_links_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_parent_links_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_persons: {
        Row: {
          birth_place: string | null
          birth_year: number | null
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          death_year: number | null
          deleted_at: string | null
          deleted_by: string | null
          ext_key: string | null
          full_name: string
          gender: string
          hidden_at: string | null
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          is_living: boolean
          locked_at: string | null
          locked_by: string | null
          merged_into: string | null
          origin_clan_id: string | null
          origin_living_public: boolean
          origin_person_id: string | null
          origin_retired_at: string | null
          origin_synced_at: string | null
          role: string | null
          source: string | null
          updated_at: string
        }
        Insert: {
          birth_place?: string | null
          birth_year?: number | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by: string
          death_year?: number | null
          deleted_at?: string | null
          deleted_by?: string | null
          ext_key?: string | null
          full_name: string
          gender: string
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_living?: boolean
          locked_at?: string | null
          locked_by?: string | null
          merged_into?: string | null
          origin_clan_id?: string | null
          origin_living_public?: boolean
          origin_person_id?: string | null
          origin_retired_at?: string | null
          origin_synced_at?: string | null
          role?: string | null
          source?: string | null
          updated_at?: string
        }
        Update: {
          birth_place?: string | null
          birth_year?: number | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          death_year?: number | null
          deleted_at?: string | null
          deleted_by?: string | null
          ext_key?: string | null
          full_name?: string
          gender?: string
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_living?: boolean
          locked_at?: string | null
          locked_by?: string | null
          merged_into?: string | null
          origin_clan_id?: string | null
          origin_living_public?: boolean
          origin_person_id?: string | null
          origin_retired_at?: string | null
          origin_synced_at?: string | null
          role?: string | null
          source?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_persons_merged_into_fkey"
            columns: ["merged_into"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_rate: {
        Row: {
          day: string
          n: number
          user_id: string
        }
        Insert: {
          day?: string
          n?: number
          user_id: string
        }
        Update: {
          day?: string
          n?: number
          user_id?: string
        }
        Relationships: []
      }
      community_reports: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: number
          note: string | null
          person_id: string
          reason: string
          reporter: string
          status: string
          weight: number
        }
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: never
          note?: string | null
          person_id: string
          reason: string
          reporter: string
          status?: string
          weight: number
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: never
          note?: string | null
          person_id?: string
          reason?: string
          reporter?: string
          status?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_spouse_links: {
        Row: {
          a_id: string
          b_id: string
          created_at: string
          created_by: string
        }
        Insert: {
          a_id: string
          b_id: string
          created_at?: string
          created_by: string
        }
        Update: {
          a_id?: string
          b_id?: string
          created_at?: string
          created_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_spouse_links_a_id_fkey"
            columns: ["a_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_spouse_links_b_id_fkey"
            columns: ["b_id"]
            isOneToOne: false
            referencedRelation: "community_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_submit_rate: {
        Row: {
          bucket: string
          hits: number
          window_start: string
        }
        Insert: {
          bucket: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      community_thanks: {
        Row: {
          at: string
          edit_id: number
          from_user: string
        }
        Insert: {
          at?: string
          edit_id: number
          from_user: string
        }
        Update: {
          at?: string
          edit_id?: number
          from_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_thanks_edit_id_fkey"
            columns: ["edit_id"]
            isOneToOne: false
            referencedRelation: "community_edits"
            referencedColumns: ["id"]
          },
        ]
      }
      contributions: {
        Row: {
          clan_id: string
          contribution_type: string
          created_at: string
          id: string
          person_id: string | null
          proposed_data: Json
          review_note: string | null
          reviewed_at: string | null
          reviewer_user_id: string | null
          status: string
          submitter_contact: string | null
          submitter_ip: unknown
          submitter_name: string | null
          submitter_note: string | null
          submitter_relation: string | null
          submitter_user_id: string | null
        }
        Insert: {
          clan_id: string
          contribution_type: string
          created_at?: string
          id?: string
          person_id?: string | null
          proposed_data: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewer_user_id?: string | null
          status?: string
          submitter_contact?: string | null
          submitter_ip?: unknown
          submitter_name?: string | null
          submitter_note?: string | null
          submitter_relation?: string | null
          submitter_user_id?: string | null
        }
        Update: {
          clan_id?: string
          contribution_type?: string
          created_at?: string
          id?: string
          person_id?: string | null
          proposed_data?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewer_user_id?: string | null
          status?: string
          submitter_contact?: string | null
          submitter_ip?: unknown
          submitter_name?: string | null
          submitter_note?: string | null
          submitter_relation?: string | null
          submitter_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contributions_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_reviewer_user_id_fkey"
            columns: ["reviewer_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_submitter_user_id_fkey"
            columns: ["submitter_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_bookmarks: {
        Row: {
          created_at: string
          entry_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          entry_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_entries: {
        Row: {
          aliases: string[]
          applicable_to: string | null
          category: Database["public"]["Enums"]["custom_category"]
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          faq: Json
          id: string
          lunar_month: number | null
          mandatory_level:
            | Database["public"]["Enums"]["custom_mandatory"]
            | null
          origins: Database["public"]["Enums"]["custom_origin"][]
          regions: string[]
          related_ids: string[]
          reliability: number | null
          scope: Database["public"]["Enums"]["custom_scope"] | null
          search_text: string | null
          sections: Json
          short_description: string | null
          sources: string | null
          status: Database["public"]["Enums"]["custom_status"]
          timing: string | null
          title: string
          updated_at: string
        }
        Insert: {
          aliases?: string[]
          applicable_to?: string | null
          category: Database["public"]["Enums"]["custom_category"]
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          faq?: Json
          id?: string
          lunar_month?: number | null
          mandatory_level?:
            | Database["public"]["Enums"]["custom_mandatory"]
            | null
          origins?: Database["public"]["Enums"]["custom_origin"][]
          regions?: string[]
          related_ids?: string[]
          reliability?: number | null
          scope?: Database["public"]["Enums"]["custom_scope"] | null
          search_text?: string | null
          sections?: Json
          short_description?: string | null
          sources?: string | null
          status?: Database["public"]["Enums"]["custom_status"]
          timing?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          aliases?: string[]
          applicable_to?: string | null
          category?: Database["public"]["Enums"]["custom_category"]
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          faq?: Json
          id?: string
          lunar_month?: number | null
          mandatory_level?:
            | Database["public"]["Enums"]["custom_mandatory"]
            | null
          origins?: Database["public"]["Enums"]["custom_origin"][]
          regions?: string[]
          related_ids?: string[]
          reliability?: number | null
          scope?: Database["public"]["Enums"]["custom_scope"] | null
          search_text?: string | null
          sections?: Json
          short_description?: string | null
          sources?: string | null
          status?: Database["public"]["Enums"]["custom_status"]
          timing?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_subscriptions: {
        Row: {
          channels: string[]
          clan_id: string
          created_at: string
          event_types: string[]
          id: string
          is_enabled: boolean
          lead_days: number[]
          scope: string
          target_id: string | null
          user_id: string
        }
        Insert: {
          channels?: string[]
          clan_id: string
          created_at?: string
          event_types?: string[]
          id?: string
          is_enabled?: boolean
          lead_days?: number[]
          scope: string
          target_id?: string | null
          user_id: string
        }
        Update: {
          channels?: string[]
          clan_id?: string
          created_at?: string
          event_types?: string[]
          id?: string
          is_enabled?: boolean
          lead_days?: number[]
          scope?: string
          target_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_subscriptions_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          clan_id: string
          created_at: string
          date_solar: string | null
          event_type: string
          external_key: string | null
          id: string
          is_yearly: boolean
          lunar_day: number | null
          lunar_is_leap: boolean
          lunar_month: number | null
          lunar_year: number | null
          notes: string | null
          related_person_id: string | null
          resting_place_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          date_solar?: string | null
          event_type?: string
          external_key?: string | null
          id?: string
          is_yearly?: boolean
          lunar_day?: number | null
          lunar_is_leap?: boolean
          lunar_month?: number | null
          lunar_year?: number | null
          notes?: string | null
          related_person_id?: string | null
          resting_place_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          date_solar?: string | null
          event_type?: string
          external_key?: string | null
          id?: string
          is_yearly?: boolean
          lunar_day?: number | null
          lunar_is_leap?: boolean
          lunar_month?: number | null
          lunar_year?: number | null
          notes?: string | null
          related_person_id?: string | null
          resting_place_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_related_person_id_fkey"
            columns: ["related_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_related_person_id_fkey"
            columns: ["related_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_resting_place_id_fkey"
            columns: ["resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
        ]
      }
      export_jobs: {
        Row: {
          attempts: number
          bytes: number | null
          clan_id: string
          created_at: string
          error: string | null
          file_path: string | null
          finished_at: string | null
          heartbeat_at: string | null
          id: string
          options: Json
          person_count: number | null
          stage: string | null
          started_at: string | null
          status: string
          user_id: string
          worker: string | null
        }
        Insert: {
          attempts?: number
          bytes?: number | null
          clan_id: string
          created_at?: string
          error?: string | null
          file_path?: string | null
          finished_at?: string | null
          heartbeat_at?: string | null
          id?: string
          options?: Json
          person_count?: number | null
          stage?: string | null
          started_at?: string | null
          status?: string
          user_id: string
          worker?: string | null
        }
        Update: {
          attempts?: number
          bytes?: number | null
          clan_id?: string
          created_at?: string
          error?: string | null
          file_path?: string | null
          finished_at?: string | null
          heartbeat_at?: string | null
          id?: string
          options?: Json
          person_count?: number | null
          stage?: string | null
          started_at?: string | null
          status?: string
          user_id?: string
          worker?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "export_jobs_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      export_slots: {
        Row: {
          clan_id: string
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          clan_id: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          clan_id?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "export_slots_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      export_workers: {
        Row: {
          id: string
          max_persons: number
          seen_at: string
        }
        Insert: {
          id: string
          max_persons?: number
          seen_at?: string
        }
        Update: {
          id?: string
          max_persons?: number
          seen_at?: string
        }
        Relationships: []
      }
      families: {
        Row: {
          clan_id: string
          created_at: string
          deleted_at: string | null
          external_key: string | null
          husband_id: string | null
          id: string
          notes: string | null
          spouse_order: number | null
          union_type: string | null
          wife_id: string | null
        }
        Insert: {
          clan_id: string
          created_at?: string
          deleted_at?: string | null
          external_key?: string | null
          husband_id?: string | null
          id?: string
          notes?: string | null
          spouse_order?: number | null
          union_type?: string | null
          wife_id?: string | null
        }
        Update: {
          clan_id?: string
          created_at?: string
          deleted_at?: string | null
          external_key?: string | null
          husband_id?: string | null
          id?: string
          notes?: string | null
          spouse_order?: number | null
          union_type?: string | null
          wife_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "families_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_husband_fk"
            columns: ["husband_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_husband_fk"
            columns: ["husband_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_wife_fk"
            columns: ["wife_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_wife_fk"
            columns: ["wife_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      family_questions: {
        Row: {
          about_person_id: string | null
          answered_at: string | null
          ask_person_id: string | null
          asked_by: string | null
          clan_id: string
          created_at: string
          id: string
          question: string
          status: string
        }
        Insert: {
          about_person_id?: string | null
          answered_at?: string | null
          ask_person_id?: string | null
          asked_by?: string | null
          clan_id: string
          created_at?: string
          id?: string
          question: string
          status?: string
        }
        Update: {
          about_person_id?: string | null
          answered_at?: string | null
          ask_person_id?: string | null
          asked_by?: string | null
          clan_id?: string
          created_at?: string
          id?: string
          question?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_questions_about_person_id_fkey"
            columns: ["about_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_questions_about_person_id_fkey"
            columns: ["about_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_questions_ask_person_id_fkey"
            columns: ["ask_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_questions_ask_person_id_fkey"
            columns: ["ask_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_questions_asked_by_fkey"
            columns: ["asked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_questions_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      fb_page_credentials: {
        Row: {
          ciphertext: string
          hint: string
          is_active: boolean
          last_check_at: string | null
          last_check_error: string | null
          last_check_ok: boolean | null
          page_id: string
          page_name: string | null
          token_expires_at: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          ciphertext: string
          hint: string
          is_active?: boolean
          last_check_at?: string | null
          last_check_error?: string | null
          last_check_ok?: boolean | null
          page_id: string
          page_name?: string | null
          token_expires_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ciphertext?: string
          hint?: string
          is_active?: boolean
          last_check_at?: string | null
          last_check_error?: string | null
          last_check_ok?: boolean | null
          page_id?: string
          page_name?: string | null
          token_expires_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fb_page_credentials_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          admin_note: string | null
          admin_reply: string | null
          app_version: string | null
          category: Database["public"]["Enums"]["feedback_category"]
          clan_id: string | null
          contact: string | null
          created_at: string
          id: string
          message: string
          page_path: string | null
          page_url: string | null
          replied_at: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["feedback_status"]
          submitter_ip_hash: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          admin_note?: string | null
          admin_reply?: string | null
          app_version?: string | null
          category?: Database["public"]["Enums"]["feedback_category"]
          clan_id?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          message: string
          page_path?: string | null
          page_url?: string | null
          replied_at?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          submitter_ip_hash?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          admin_note?: string | null
          admin_reply?: string | null
          app_version?: string | null
          category?: Database["public"]["Enums"]["feedback_category"]
          clan_id?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          message?: string
          page_path?: string | null
          page_url?: string | null
          replied_at?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          submitter_ip_hash?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      fund_audit: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string | null
          amount: number | null
          at: string
          clan_id: string
          direction: string | null
          fund: string | null
          id: string
          note: string | null
          occurred_on: string | null
          txn_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string | null
          amount?: number | null
          at?: string
          clan_id: string
          direction?: string | null
          fund?: string | null
          id?: string
          note?: string | null
          occurred_on?: string | null
          txn_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string | null
          amount?: number | null
          at?: string
          clan_id?: string
          direction?: string | null
          fund?: string | null
          id?: string
          note?: string | null
          occurred_on?: string | null
          txn_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fund_audit_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      fund_transactions: {
        Row: {
          amount: number
          category: string | null
          clan_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          direction: string
          fund: string
          id: string
          note: string | null
          occurred_on: string
          updated_at: string
        }
        Insert: {
          amount: number
          category?: string | null
          clan_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          direction: string
          fund?: string
          id?: string
          note?: string | null
          occurred_on?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string | null
          clan_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          direction?: string
          fund?: string
          id?: string
          note?: string | null
          occurred_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fund_transactions_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fund_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      giapha_import_chunks: {
        Row: {
          job_id: string
          people: Json
          seq: number
        }
        Insert: {
          job_id: string
          people: Json
          seq: number
        }
        Update: {
          job_id?: string
          people?: Json
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "giapha_import_chunks_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "giapha_import_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      giapha_import_jobs: {
        Row: {
          all_ids: Json
          clan_id: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          result: Json | null
          scraped: number
          source_id: string
          source_url: string | null
          status: string
          total: number
          updated_at: string
        }
        Insert: {
          all_ids?: Json
          clan_id?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          result?: Json | null
          scraped?: number
          source_id: string
          source_url?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          all_ids?: Json
          clan_id?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          result?: Json | null
          scraped?: number
          source_id?: string
          source_url?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "giapha_import_jobs_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giapha_import_jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      heritage_items: {
        Row: {
          address: string | null
          body: string | null
          built_year: number | null
          category: Database["public"]["Enums"]["heritage_category"]
          clan_id: string
          cover_media_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          external_key: string | null
          id: string
          latitude: number | null
          location_name: string | null
          longitude: number | null
          province_code: string | null
          sections: Json
          sort: number
          status: Database["public"]["Enums"]["heritage_status"]
          summary: string | null
          title: string
          updated_at: string
          ward_code: string | null
        }
        Insert: {
          address?: string | null
          body?: string | null
          built_year?: number | null
          category: Database["public"]["Enums"]["heritage_category"]
          clan_id: string
          cover_media_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          external_key?: string | null
          id?: string
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          province_code?: string | null
          sections?: Json
          sort?: number
          status?: Database["public"]["Enums"]["heritage_status"]
          summary?: string | null
          title: string
          updated_at?: string
          ward_code?: string | null
        }
        Update: {
          address?: string | null
          body?: string | null
          built_year?: number | null
          category?: Database["public"]["Enums"]["heritage_category"]
          clan_id?: string
          cover_media_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          external_key?: string | null
          id?: string
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          province_code?: string | null
          sections?: Json
          sort?: number
          status?: Database["public"]["Enums"]["heritage_status"]
          summary?: string | null
          title?: string
          updated_at?: string
          ward_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "heritage_items_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_items_cover_fk"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "heritage_media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_items_province_code_fkey"
            columns: ["province_code"]
            isOneToOne: false
            referencedRelation: "vn_provinces"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "heritage_items_ward_code_fkey"
            columns: ["ward_code"]
            isOneToOne: false
            referencedRelation: "vn_wards"
            referencedColumns: ["code"]
          },
        ]
      }
      heritage_media: {
        Row: {
          bytes: number | null
          caption: string | null
          clan_id: string
          created_at: string
          duration_sec: number | null
          external_url: string | null
          id: string
          item_id: string
          kind: Database["public"]["Enums"]["heritage_media_kind"]
          path: string | null
          sort: number
        }
        Insert: {
          bytes?: number | null
          caption?: string | null
          clan_id: string
          created_at?: string
          duration_sec?: number | null
          external_url?: string | null
          id?: string
          item_id: string
          kind: Database["public"]["Enums"]["heritage_media_kind"]
          path?: string | null
          sort?: number
        }
        Update: {
          bytes?: number | null
          caption?: string | null
          clan_id?: string
          created_at?: string
          duration_sec?: number | null
          external_url?: string | null
          id?: string
          item_id?: string
          kind?: Database["public"]["Enums"]["heritage_media_kind"]
          path?: string | null
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "heritage_media_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_media_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "heritage_items"
            referencedColumns: ["id"]
          },
        ]
      }
      heritage_people: {
        Row: {
          clan_id: string
          created_at: string
          id: string
          item_id: string
          person_id: string
          role_note: string | null
        }
        Insert: {
          clan_id: string
          created_at?: string
          id?: string
          item_id: string
          person_id: string
          role_note?: string | null
        }
        Update: {
          clan_id?: string
          created_at?: string
          id?: string
          item_id?: string
          person_id?: string
          role_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "heritage_people_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_people_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "heritage_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_people_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_people_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sources: {
        Row: {
          author: string | null
          code: string
          created_at: string
          edition: string | null
          id: string
          notes: string | null
          published_year: number | null
          tier: string
          title: string
          translator: string | null
          url: string | null
        }
        Insert: {
          author?: string | null
          code: string
          created_at?: string
          edition?: string | null
          id?: string
          notes?: string | null
          published_year?: number | null
          tier: string
          title: string
          translator?: string | null
          url?: string | null
        }
        Update: {
          author?: string | null
          code?: string
          created_at?: string
          edition?: string | null
          id?: string
          notes?: string | null
          published_year?: number | null
          tier?: string
          title?: string
          translator?: string | null
          url?: string | null
        }
        Relationships: []
      }
      honor_entries: {
        Row: {
          amount: number | null
          category: string
          clan_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          honoree_name: string
          id: string
          note: string | null
          occurred_on: string | null
          person_id: string | null
          sort: number
          updated_at: string
        }
        Insert: {
          amount?: number | null
          category?: string
          clan_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          honoree_name: string
          id?: string
          note?: string | null
          occurred_on?: string | null
          person_id?: string | null
          sort?: number
          updated_at?: string
        }
        Update: {
          amount?: number | null
          category?: string
          clan_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          honoree_name?: string
          id?: string
          note?: string | null
          occurred_on?: string | null
          person_id?: string | null
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "honor_entries_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      ladder_backgrounds: {
        Row: {
          builtin: boolean
          id: string
          image_doc: string | null
          image_ngang: string | null
          name_en: string | null
          name_vi: string
          points_doc: Json | null
          points_ngang: Json | null
          sort: number
          updated_at: string
          updated_by: string | null
          visible: boolean
        }
        Insert: {
          builtin?: boolean
          id: string
          image_doc?: string | null
          image_ngang?: string | null
          name_en?: string | null
          name_vi: string
          points_doc?: Json | null
          points_ngang?: Json | null
          sort?: number
          updated_at?: string
          updated_by?: string | null
          visible?: boolean
        }
        Update: {
          builtin?: boolean
          id?: string
          image_doc?: string | null
          image_ngang?: string | null
          name_en?: string | null
          name_vi?: string
          points_doc?: Json | null
          points_ngang?: Json | null
          sort?: number
          updated_at?: string
          updated_by?: string | null
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ladder_backgrounds_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_admin_log: {
        Row: {
          args: Json | null
          at: string
          clan_id: string | null
          id: number
          is_error: boolean
          result: string | null
          token_id: string | null
          tool: string
          user_id: string
        }
        Insert: {
          args?: Json | null
          at?: string
          clan_id?: string | null
          id?: never
          is_error?: boolean
          result?: string | null
          token_id?: string | null
          tool: string
          user_id: string
        }
        Update: {
          args?: Json | null
          at?: string
          clan_id?: string | null
          id?: never
          is_error?: boolean
          result?: string | null
          token_id?: string | null
          tool?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcp_admin_log_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "api_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_room_items: {
        Row: {
          caption: string | null
          clan_id: string
          created_at: string
          id: string
          image_path: string | null
          image_url: string | null
          kind: string
          model_url: string | null
          person_id: string | null
          room_id: string
          sort: number
          subtitle: string | null
          transform: Json | null
          updated_at: string
        }
        Insert: {
          caption?: string | null
          clan_id: string
          created_at?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          kind?: string
          model_url?: string | null
          person_id?: string | null
          room_id: string
          sort?: number
          subtitle?: string | null
          transform?: Json | null
          updated_at?: string
        }
        Update: {
          caption?: string | null
          clan_id?: string
          created_at?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          kind?: string
          model_url?: string | null
          person_id?: string | null
          room_id?: string
          sort?: number
          subtitle?: string | null
          transform?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_room_items_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_room_items_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_room_items_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_room_items_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "memory_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_rooms: {
        Row: {
          clan_id: string
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_public: boolean
          name: string
          sort: number
          theme: string
          updated_at: string
        }
        Insert: {
          clan_id: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          sort?: number
          theme?: string
          updated_at?: string
        }
        Update: {
          clan_id?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          sort?: number
          theme?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_rooms_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          body: string | null
          channel: string
          clan_id: string
          event_key: string
          id: string
          read_at: string | null
          sent_at: string
          status: string
          title: string | null
          url: string | null
          user_id: string
        }
        Insert: {
          body?: string | null
          channel: string
          clan_id: string
          event_key: string
          id?: string
          read_at?: string | null
          sent_at?: string
          status: string
          title?: string | null
          url?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          channel?: string
          clan_id?: string
          event_key?: string
          id?: string
          read_at?: string | null
          sent_at?: string
          status?: string
          title?: string | null
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_token: string
          actions: string[]
          consumed_action: string | null
          consumed_at: string | null
          created_at: string
          id: string
          kind: string
          payload: Json
          read_at: string | null
          target_id: string | null
          user_id: string
        }
        Insert: {
          action_token: string
          actions?: string[]
          consumed_action?: string | null
          consumed_at?: string | null
          created_at?: string
          id?: string
          kind: string
          payload?: Json
          read_at?: string | null
          target_id?: string | null
          user_id: string
        }
        Update: {
          action_token?: string
          actions?: string[]
          consumed_action?: string | null
          consumed_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          payload?: Json
          read_at?: string | null
          target_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      oauth_clients: {
        Row: {
          client_id: string
          client_name: string
          created_at: string
          last_used_at: string | null
          redirect_uris: string[]
        }
        Insert: {
          client_id: string
          client_name: string
          created_at?: string
          last_used_at?: string | null
          redirect_uris: string[]
        }
        Update: {
          client_id?: string
          client_name?: string
          created_at?: string
          last_used_at?: string | null
          redirect_uris?: string[]
        }
        Relationships: []
      }
      oauth_codes: {
        Row: {
          clan_id: string | null
          clan_ids: string[] | null
          client_id: string
          code_challenge: string
          code_hash: string
          expires_at: string
          grant_id: string | null
          redirect_uri: string
          scope: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          clan_id?: string | null
          clan_ids?: string[] | null
          client_id: string
          code_challenge: string
          code_hash: string
          expires_at: string
          grant_id?: string | null
          redirect_uri: string
          scope: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          clan_id?: string | null
          clan_ids?: string[] | null
          client_id?: string
          code_challenge?: string
          code_hash?: string
          expires_at?: string
          grant_id?: string | null
          redirect_uri?: string
          scope?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_codes_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_codes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "oauth_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      oauth_tokens: {
        Row: {
          client_id: string
          expires_at: string
          grant_id: string
          kind: string
          revoked_at: string | null
          token_hash: string
        }
        Insert: {
          client_id: string
          expires_at: string
          grant_id: string
          kind: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          client_id?: string
          expires_at?: string
          grant_id?: string
          kind?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "oauth_clients"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "oauth_tokens_grant_id_fkey"
            columns: ["grant_id"]
            isOneToOne: false
            referencedRelation: "api_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      occasion_items: {
        Row: {
          assignee_person_id: string | null
          category: string
          clan_id: string
          created_at: string
          done: boolean
          done_at: string | null
          id: string
          note: string | null
          offset_days: number
          plan_id: string
          sort: number
          time_of_day: string | null
          title: string
          whole_clan: boolean
        }
        Insert: {
          assignee_person_id?: string | null
          category?: string
          clan_id: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: string
          note?: string | null
          offset_days: number
          plan_id: string
          sort?: number
          time_of_day?: string | null
          title: string
          whole_clan?: boolean
        }
        Update: {
          assignee_person_id?: string | null
          category?: string
          clan_id?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: string
          note?: string | null
          offset_days?: number
          plan_id?: string
          sort?: number
          time_of_day?: string | null
          title?: string
          whole_clan?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "occasion_items_assignee_person_id_fkey"
            columns: ["assignee_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "occasion_items_assignee_person_id_fkey"
            columns: ["assignee_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "occasion_items_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "occasion_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "occasion_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      occasion_plans: {
        Row: {
          anchor_date: string
          clan_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          public: boolean
          region: string | null
          title: string
          updated_at: string
          year: number
        }
        Insert: {
          anchor_date: string
          clan_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          public?: boolean
          region?: string | null
          title: string
          updated_at?: string
          year: number
        }
        Update: {
          anchor_date?: string
          clan_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          public?: boolean
          region?: string | null
          title?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "occasion_plans_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      person_addresses: {
        Row: {
          clan_id: string
          country: string
          person_id: string
          province_code: string | null
          street_detail: string | null
          updated_at: string
          updated_by: string | null
          ward_code: string | null
        }
        Insert: {
          clan_id: string
          country?: string
          person_id: string
          province_code?: string | null
          street_detail?: string | null
          updated_at?: string
          updated_by?: string | null
          ward_code?: string | null
        }
        Update: {
          clan_id?: string
          country?: string
          person_id?: string
          province_code?: string | null
          street_detail?: string | null
          updated_at?: string
          updated_by?: string | null
          ward_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_addresses_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_addresses_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_addresses_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_addresses_province_code_fkey"
            columns: ["province_code"]
            isOneToOne: false
            referencedRelation: "vn_provinces"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "person_addresses_ward_code_fkey"
            columns: ["ward_code"]
            isOneToOne: false
            referencedRelation: "vn_wards"
            referencedColumns: ["code"]
          },
        ]
      }
      person_citations: {
        Row: {
          clan_id: string
          confidence: string
          created_at: string
          event_id: string | null
          family_id: string | null
          field: string
          heritage_item_id: string | null
          id: string
          locator: string
          note: string | null
          person_id: string | null
          quote: string
          resting_place_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_id: string
          value: string | null
        }
        Insert: {
          clan_id: string
          confidence: string
          created_at?: string
          event_id?: string | null
          family_id?: string | null
          field: string
          heritage_item_id?: string | null
          id?: string
          locator: string
          note?: string | null
          person_id?: string | null
          quote: string
          resting_place_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id: string
          value?: string | null
        }
        Update: {
          clan_id?: string
          confidence?: string
          created_at?: string
          event_id?: string | null
          family_id?: string | null
          field?: string
          heritage_item_id?: string | null
          id?: string
          locator?: string
          note?: string | null
          person_id?: string | null
          quote?: string
          resting_place_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_citations_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_heritage_item_id_fkey"
            columns: ["heritage_item_id"]
            isOneToOne: false
            referencedRelation: "heritage_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_resting_place_id_fkey"
            columns: ["resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_citations_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "historical_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      person_facts: {
        Row: {
          clan_id: string
          created_at: string
          created_by: string | null
          fact_type: string | null
          from_year: number | null
          id: string
          lunar_day: number | null
          lunar_is_leap: boolean
          lunar_month: number | null
          lunar_year: number | null
          note: string | null
          person_id: string
          place: string | null
          sort: number
          tag: string
          to_year: number | null
          updated_at: string
          value: string | null
        }
        Insert: {
          clan_id: string
          created_at?: string
          created_by?: string | null
          fact_type?: string | null
          from_year?: number | null
          id?: string
          lunar_day?: number | null
          lunar_is_leap?: boolean
          lunar_month?: number | null
          lunar_year?: number | null
          note?: string | null
          person_id: string
          place?: string | null
          sort?: number
          tag: string
          to_year?: number | null
          updated_at?: string
          value?: string | null
        }
        Update: {
          clan_id?: string
          created_at?: string
          created_by?: string | null
          fact_type?: string | null
          from_year?: number | null
          id?: string
          lunar_day?: number | null
          lunar_is_leap?: boolean
          lunar_month?: number | null
          lunar_year?: number | null
          note?: string | null
          person_id?: string
          place?: string | null
          sort?: number
          tag?: string
          to_year?: number | null
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_facts_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_facts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_facts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      person_links: {
        Row: {
          clan_a_id: string
          clan_b_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string
          id: string
          invite_token: string | null
          link_type: string
          note: string | null
          person_a_id: string
          person_b_id: string | null
          person_b_name_hint: string | null
          revoked_at: string | null
          status: string
        }
        Insert: {
          clan_a_id: string
          clan_b_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by: string
          id?: string
          invite_token?: string | null
          link_type?: string
          note?: string | null
          person_a_id: string
          person_b_id?: string | null
          person_b_name_hint?: string | null
          revoked_at?: string | null
          status?: string
        }
        Update: {
          clan_a_id?: string
          clan_b_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          invite_token?: string | null
          link_type?: string
          note?: string | null
          person_a_id?: string
          person_b_id?: string | null
          person_b_name_hint?: string | null
          revoked_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_links_person_a_id_clan_a_id_fkey"
            columns: ["person_a_id", "clan_a_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id", "clan_id"]
          },
          {
            foreignKeyName: "person_links_person_a_id_clan_a_id_fkey"
            columns: ["person_a_id", "clan_a_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id", "clan_id"]
          },
          {
            foreignKeyName: "person_links_person_b_id_clan_b_id_fkey"
            columns: ["person_b_id", "clan_b_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id", "clan_id"]
          },
          {
            foreignKeyName: "person_links_person_b_id_clan_b_id_fkey"
            columns: ["person_b_id", "clan_b_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id", "clan_id"]
          },
        ]
      }
      person_memories: {
        Row: {
          allow_ai_reuse: boolean
          applied_to: Json
          author_name: string | null
          author_relation: string | null
          author_user_id: string | null
          body: string | null
          clan_id: string
          created_at: string
          duration_sec: number | null
          external_url: string | null
          guest_key: string | null
          id: string
          identify: boolean
          kind: string
          media_mime: string | null
          media_path: string | null
          person_id: string | null
          place: string | null
          question_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string | null
          status: string
          topic: string | null
          transcript: string | null
          updated_at: string
          via_link_id: string | null
          visibility: string
          year_approx: number | null
        }
        Insert: {
          allow_ai_reuse?: boolean
          applied_to?: Json
          author_name?: string | null
          author_relation?: string | null
          author_user_id?: string | null
          body?: string | null
          clan_id: string
          created_at?: string
          duration_sec?: number | null
          external_url?: string | null
          guest_key?: string | null
          id?: string
          identify?: boolean
          kind: string
          media_mime?: string | null
          media_path?: string | null
          person_id?: string | null
          place?: string | null
          question_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string | null
          status?: string
          topic?: string | null
          transcript?: string | null
          updated_at?: string
          via_link_id?: string | null
          visibility?: string
          year_approx?: number | null
        }
        Update: {
          allow_ai_reuse?: boolean
          applied_to?: Json
          author_name?: string | null
          author_relation?: string | null
          author_user_id?: string | null
          body?: string | null
          clan_id?: string
          created_at?: string
          duration_sec?: number | null
          external_url?: string | null
          guest_key?: string | null
          id?: string
          identify?: boolean
          kind?: string
          media_mime?: string | null
          media_path?: string | null
          person_id?: string | null
          place?: string | null
          question_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string | null
          status?: string
          topic?: string | null
          transcript?: string | null
          updated_at?: string
          via_link_id?: string | null
          visibility?: string
          year_approx?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "person_memories_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_question_fk"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "family_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_memories_via_link_id_fkey"
            columns: ["via_link_id"]
            isOneToOne: false
            referencedRelation: "share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      person_reigns: {
        Row: {
          clan_id: string
          created_at: string
          dynasty: string
          era_names: Json
          id: string
          notes: string | null
          ordinal: number | null
          person_id: string
          reign_end_year: number | null
          reign_start_year: number | null
          role: string
          sort: number
          temple_name: string | null
        }
        Insert: {
          clan_id: string
          created_at?: string
          dynasty: string
          era_names?: Json
          id?: string
          notes?: string | null
          ordinal?: number | null
          person_id: string
          reign_end_year?: number | null
          reign_start_year?: number | null
          role?: string
          sort?: number
          temple_name?: string | null
        }
        Update: {
          clan_id?: string
          created_at?: string
          dynasty?: string
          era_names?: Json
          id?: string
          notes?: string | null
          ordinal?: number | null
          person_id?: string
          reign_end_year?: number | null
          reign_start_year?: number | null
          role?: string
          sort?: number
          temple_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_reigns_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_reigns_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_reigns_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      person_timeline: {
        Row: {
          body: string
          clan_id: string
          created_at: string
          era: string | null
          id: string
          person_id: string
          sort: number
          year: number
        }
        Insert: {
          body: string
          clan_id: string
          created_at?: string
          era?: string | null
          id?: string
          person_id: string
          sort?: number
          year: number
        }
        Update: {
          body?: string
          clan_id?: string
          created_at?: string
          era?: string | null
          id?: string
          person_id?: string
          sort?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "person_timeline_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_timeline_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_timeline_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      person_titles: {
        Row: {
          clan_id: string
          created_at: string
          from_year: number | null
          id: string
          notes: string | null
          person_id: string
          sort: number
          title: string
          to_year: number | null
        }
        Insert: {
          clan_id: string
          created_at?: string
          from_year?: number | null
          id?: string
          notes?: string | null
          person_id: string
          sort?: number
          title: string
          to_year?: number | null
        }
        Update: {
          clan_id?: string
          created_at?: string
          from_year?: number | null
          id?: string
          notes?: string | null
          person_id?: string
          sort?: number
          title?: string
          to_year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "person_titles_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_titles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_titles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      persons: {
        Row: {
          adoptive_family_id: string | null
          avatar_frame: string | null
          bio: string | null
          birth_date: string | null
          birth_date_precision: string | null
          birth_date_qualifier: string | null
          birth_family_id: string | null
          birth_lunar_day: number | null
          birth_lunar_is_leap: boolean
          birth_lunar_month: number | null
          birth_lunar_year: number | null
          birth_order: number | null
          birth_place: string | null
          branch_id: string | null
          burial_place: string | null
          clan_id: string
          courtesy_name: string | null
          created_at: string
          death_anniv_lunar_day: number | null
          death_anniv_lunar_is_leap: boolean
          death_anniv_lunar_month: number | null
          death_circumstance: string | null
          death_date: string | null
          death_date_precision: string | null
          death_date_qualifier: string | null
          death_lunar_day: number | null
          death_lunar_is_leap: boolean
          death_lunar_month: number | null
          death_lunar_year: number | null
          deleted_at: string | null
          education: string | null
          external_key: string | null
          full_name: string
          full_name_unaccent: string | null
          gender: string
          generation: number | null
          id: string
          is_living: boolean
          is_root: boolean
          lifespan_years: number | null
          nickname: string | null
          occupation: string | null
          photo_path: string | null
          posthumous_name: string | null
          role: string | null
          search_text: string | null
          todo_excluded: boolean
          updated_at: string
        }
        Insert: {
          adoptive_family_id?: string | null
          avatar_frame?: string | null
          bio?: string | null
          birth_date?: string | null
          birth_date_precision?: string | null
          birth_date_qualifier?: string | null
          birth_family_id?: string | null
          birth_lunar_day?: number | null
          birth_lunar_is_leap?: boolean
          birth_lunar_month?: number | null
          birth_lunar_year?: number | null
          birth_order?: number | null
          birth_place?: string | null
          branch_id?: string | null
          burial_place?: string | null
          clan_id: string
          courtesy_name?: string | null
          created_at?: string
          death_anniv_lunar_day?: number | null
          death_anniv_lunar_is_leap?: boolean
          death_anniv_lunar_month?: number | null
          death_circumstance?: string | null
          death_date?: string | null
          death_date_precision?: string | null
          death_date_qualifier?: string | null
          death_lunar_day?: number | null
          death_lunar_is_leap?: boolean
          death_lunar_month?: number | null
          death_lunar_year?: number | null
          deleted_at?: string | null
          education?: string | null
          external_key?: string | null
          full_name: string
          full_name_unaccent?: string | null
          gender: string
          generation?: number | null
          id?: string
          is_living?: boolean
          is_root?: boolean
          lifespan_years?: number | null
          nickname?: string | null
          occupation?: string | null
          photo_path?: string | null
          posthumous_name?: string | null
          role?: string | null
          search_text?: string | null
          todo_excluded?: boolean
          updated_at?: string
        }
        Update: {
          adoptive_family_id?: string | null
          avatar_frame?: string | null
          bio?: string | null
          birth_date?: string | null
          birth_date_precision?: string | null
          birth_date_qualifier?: string | null
          birth_family_id?: string | null
          birth_lunar_day?: number | null
          birth_lunar_is_leap?: boolean
          birth_lunar_month?: number | null
          birth_lunar_year?: number | null
          birth_order?: number | null
          birth_place?: string | null
          branch_id?: string | null
          burial_place?: string | null
          clan_id?: string
          courtesy_name?: string | null
          created_at?: string
          death_anniv_lunar_day?: number | null
          death_anniv_lunar_is_leap?: boolean
          death_anniv_lunar_month?: number | null
          death_circumstance?: string | null
          death_date?: string | null
          death_date_precision?: string | null
          death_date_qualifier?: string | null
          death_lunar_day?: number | null
          death_lunar_is_leap?: boolean
          death_lunar_month?: number | null
          death_lunar_year?: number | null
          deleted_at?: string | null
          education?: string | null
          external_key?: string | null
          full_name?: string
          full_name_unaccent?: string | null
          gender?: string
          generation?: number | null
          id?: string
          is_living?: boolean
          is_root?: boolean
          lifespan_years?: number | null
          nickname?: string | null
          occupation?: string | null
          photo_path?: string | null
          posthumous_name?: string | null
          role?: string | null
          search_text?: string | null
          todo_excluded?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "persons_adoptive_family_fk"
            columns: ["adoptive_family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_adoptive_family_fk"
            columns: ["adoptive_family_id"]
            isOneToOne: false
            referencedRelation: "families_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_birth_family_fk"
            columns: ["birth_family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_birth_family_fk"
            columns: ["birth_family_id"]
            isOneToOne: false
            referencedRelation: "families_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_branch_fk"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_faces: {
        Row: {
          box_h: number
          box_w: number
          box_x: number
          box_y: number
          clan_id: string
          created_at: string
          guest_key: string | null
          id: string
          memory_id: string
          person_id: string | null
          reviewed_by: string | null
          status: string
          suggested_name: string | null
          suggested_note: string | null
          tagged_by: string | null
          tagger_name: string | null
        }
        Insert: {
          box_h: number
          box_w: number
          box_x: number
          box_y: number
          clan_id: string
          created_at?: string
          guest_key?: string | null
          id?: string
          memory_id: string
          person_id?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_name?: string | null
          suggested_note?: string | null
          tagged_by?: string | null
          tagger_name?: string | null
        }
        Update: {
          box_h?: number
          box_w?: number
          box_x?: number
          box_y?: number
          clan_id?: string
          created_at?: string
          guest_key?: string | null
          id?: string
          memory_id?: string
          person_id?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_name?: string | null
          suggested_note?: string | null
          tagged_by?: string | null
          tagger_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_faces_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_faces_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "person_memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_faces_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_faces_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_faces_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_faces_tagged_by_fkey"
            columns: ["tagged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string | null
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      podcast_episodes: {
        Row: {
          created_at: string
          description: string | null
          duration_seconds: number | null
          fb_video_id: string
          id: string
          is_visible: boolean
          permalink_url: string
          published_at: string
          synced_at: string
          thumbnail_url: string | null
          title: string
          title_edited: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          fb_video_id: string
          id?: string
          is_visible?: boolean
          permalink_url: string
          published_at: string
          synced_at?: string
          thumbnail_url?: string | null
          title: string
          title_edited?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          fb_video_id?: string
          id?: string
          is_visible?: boolean
          permalink_url?: string
          published_at?: string
          synced_at?: string
          thumbnail_url?: string | null
          title?: string
          title_edited?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          is_platform_admin: boolean
          is_suspended: boolean
          locale: string | null
          max_clans: number
          notify_monthly_lunar: boolean
          notify_occasions: boolean
          notify_via_push: boolean
          notify_weekly_digest: boolean
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          is_platform_admin?: boolean
          is_suspended?: boolean
          locale?: string | null
          max_clans?: number
          notify_monthly_lunar?: boolean
          notify_occasions?: boolean
          notify_via_push?: boolean
          notify_weekly_digest?: boolean
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          is_platform_admin?: boolean
          is_suspended?: boolean
          locale?: string | null
          max_clans?: number
          notify_monthly_lunar?: boolean
          notify_occasions?: boolean
          notify_via_push?: boolean
          notify_weekly_digest?: boolean
        }
        Relationships: []
      }
      purged_orphan_families: {
        Row: {
          clan_id: string
          family_id: string
          purged_at: string
          snapshot: Json
        }
        Insert: {
          clan_id: string
          family_id: string
          purged_at?: string
          snapshot: Json
        }
        Update: {
          clan_id?: string
          family_id?: string
          purged_at?: string
          snapshot?: Json
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          failure_count: number
          id: string
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          failure_count?: number
          id?: string
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          failure_count?: number
          id?: string
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quiz_scores: {
        Row: {
          clan_id: string
          correct: number
          created_at: string
          player_name: string
          score: number
          total: number
          user_id: string
          week: string
        }
        Insert: {
          clan_id: string
          correct: number
          created_at?: string
          player_name: string
          score: number
          total: number
          user_id?: string
          week: string
        }
        Update: {
          clan_id?: string
          correct?: number
          created_at?: string
          player_name?: string
          score?: number
          total?: number
          user_id?: string
          week?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_scores_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_scores_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resting_place_occupants: {
        Row: {
          clan_id: string
          created_at: string
          id: string
          note: string | null
          person_id: string
          resting_place_id: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          id?: string
          note?: string | null
          person_id: string
          resting_place_id: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          id?: string
          note?: string | null
          person_id?: string
          resting_place_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resting_place_occupants_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_place_occupants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_place_occupants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_place_occupants_resting_place_id_fkey"
            columns: ["resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
        ]
      }
      resting_place_photos: {
        Row: {
          caption: string | null
          clan_id: string
          created_at: string
          id: string
          path: string
          resting_place_id: string
          sort: number
        }
        Insert: {
          caption?: string | null
          clan_id: string
          created_at?: string
          id?: string
          path: string
          resting_place_id: string
          sort?: number
        }
        Update: {
          caption?: string | null
          clan_id?: string
          created_at?: string
          id?: string
          path?: string
          resting_place_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "resting_place_photos_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_place_photos_resting_place_id_fkey"
            columns: ["resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
        ]
      }
      resting_place_relocations: {
        Row: {
          clan_id: string
          created_at: string
          from_label: string | null
          id: string
          moved_on: string | null
          note: string | null
          resting_place_id: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          from_label?: string | null
          id?: string
          moved_on?: string | null
          note?: string | null
          resting_place_id: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          from_label?: string | null
          id?: string
          moved_on?: string | null
          note?: string | null
          resting_place_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resting_place_relocations_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_place_relocations_resting_place_id_fkey"
            columns: ["resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
        ]
      }
      resting_places: {
        Row: {
          address: string | null
          built_year: number | null
          cemetery_id: string | null
          clan_id: string
          created_at: string
          deleted_at: string | null
          external_key: string | null
          id: string
          kind: Database["public"]["Enums"]["resting_place_kind"]
          latitude: number | null
          location_detail: string | null
          location_name: string | null
          longitude: number | null
          material: string | null
          name: string | null
          notes: string | null
          orientation: string | null
          province_code: string | null
          status: Database["public"]["Enums"]["resting_place_status"]
          updated_at: string
          ward_code: string | null
        }
        Insert: {
          address?: string | null
          built_year?: number | null
          cemetery_id?: string | null
          clan_id: string
          created_at?: string
          deleted_at?: string | null
          external_key?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["resting_place_kind"]
          latitude?: number | null
          location_detail?: string | null
          location_name?: string | null
          longitude?: number | null
          material?: string | null
          name?: string | null
          notes?: string | null
          orientation?: string | null
          province_code?: string | null
          status?: Database["public"]["Enums"]["resting_place_status"]
          updated_at?: string
          ward_code?: string | null
        }
        Update: {
          address?: string | null
          built_year?: number | null
          cemetery_id?: string | null
          clan_id?: string
          created_at?: string
          deleted_at?: string | null
          external_key?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["resting_place_kind"]
          latitude?: number | null
          location_detail?: string | null
          location_name?: string | null
          longitude?: number | null
          material?: string | null
          name?: string | null
          notes?: string | null
          orientation?: string | null
          province_code?: string | null
          status?: Database["public"]["Enums"]["resting_place_status"]
          updated_at?: string
          ward_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resting_places_cemetery_id_fkey"
            columns: ["cemetery_id"]
            isOneToOne: false
            referencedRelation: "cemeteries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_places_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resting_places_province_code_fkey"
            columns: ["province_code"]
            isOneToOne: false
            referencedRelation: "vn_provinces"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "resting_places_ward_code_fkey"
            columns: ["ward_code"]
            isOneToOne: false
            referencedRelation: "vn_wards"
            referencedColumns: ["code"]
          },
        ]
      }
      share_links: {
        Row: {
          allow: Json
          clan_id: string
          contrib_paused_at: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          is_revoked: boolean
          recipient_label: string | null
          root_heritage_item_id: string | null
          root_person_id: string | null
          root_resting_place_id: string | null
          scope: string
          token: string
          use_count: number
        }
        Insert: {
          allow?: Json
          clan_id: string
          contrib_paused_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          is_revoked?: boolean
          recipient_label?: string | null
          root_heritage_item_id?: string | null
          root_person_id?: string | null
          root_resting_place_id?: string | null
          scope?: string
          token: string
          use_count?: number
        }
        Update: {
          allow?: Json
          clan_id?: string
          contrib_paused_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          is_revoked?: boolean
          recipient_label?: string | null
          root_heritage_item_id?: string | null
          root_person_id?: string | null
          root_resting_place_id?: string | null
          scope?: string
          token?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "share_links_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_root_heritage_item_id_fkey"
            columns: ["root_heritage_item_id"]
            isOneToOne: false
            referencedRelation: "heritage_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_root_person_id_fkey"
            columns: ["root_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_root_person_id_fkey"
            columns: ["root_person_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_root_resting_place_id_fkey"
            columns: ["root_resting_place_id"]
            isOneToOne: false
            referencedRelation: "resting_places"
            referencedColumns: ["id"]
          },
        ]
      }
      share_view_rate: {
        Row: {
          id: number
          ip: string
          request_count: number
          window_start: string
        }
        Insert: {
          id?: number
          ip: string
          request_count?: number
          window_start: string
        }
        Update: {
          id?: number
          ip?: string
          request_count?: number
          window_start?: string
        }
        Relationships: []
      }
      terms_consents: {
        Row: {
          accepted_at: string
          id: number
          source: string
          user_id: string
          version: string
        }
        Insert: {
          accepted_at?: string
          id?: never
          source?: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          id?: never
          source?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      theme_assets: {
        Row: {
          alt: string | null
          alt_en: string | null
          bytes: number | null
          created_at: string
          credit: string | null
          height: number | null
          id: string
          kind: string
          license: string | null
          path: string
          sort: number
          theme_id: string
          width: number | null
        }
        Insert: {
          alt?: string | null
          alt_en?: string | null
          bytes?: number | null
          created_at?: string
          credit?: string | null
          height?: number | null
          id?: string
          kind: string
          license?: string | null
          path: string
          sort?: number
          theme_id: string
          width?: number | null
        }
        Update: {
          alt?: string | null
          alt_en?: string | null
          bytes?: number | null
          created_at?: string
          credit?: string | null
          height?: number | null
          id?: string
          kind?: string
          license?: string | null
          path?: string
          sort?: number
          theme_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "theme_assets_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "themes"
            referencedColumns: ["id"]
          },
        ]
      }
      theme_versions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          snapshot: Json
          theme_id: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          snapshot: Json
          theme_id: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          snapshot?: Json
          theme_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "theme_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "theme_versions_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "themes"
            referencedColumns: ["id"]
          },
        ]
      }
      themes: {
        Row: {
          countdown: Json
          created_at: string
          created_by: string | null
          description: string | null
          greeting: Json
          id: string
          name: string
          name_en: string | null
          priority: number
          published_at: string | null
          schedule: Json
          slots: Json
          slug: string
          status: string
          tokens: Json
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          countdown?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          greeting?: Json
          id?: string
          name: string
          name_en?: string | null
          priority?: number
          published_at?: string | null
          schedule?: Json
          slots?: Json
          slug: string
          status?: string
          tokens?: Json
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          countdown?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          greeting?: Json
          id?: string
          name?: string
          name_en?: string | null
          priority?: number
          published_at?: string | null
          schedule?: Json
          slots?: Json
          slug?: string
          status?: string
          tokens?: Json
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "themes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "themes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tree_canvases: {
        Row: {
          clan_id: string
          created_at: string
          created_by: string | null
          id: string
          layout: Json
          name: string
          updated_at: string
        }
        Insert: {
          clan_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          layout?: Json
          name: string
          updated_at?: string
        }
        Update: {
          clan_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          layout?: Json
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tree_canvases_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
      vn_provinces: {
        Row: {
          code: string
          created_at: string
          name: string
          name_unaccent: string
          region: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          name: string
          name_unaccent: string
          region: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          name?: string
          name_unaccent?: string
          region?: string
          updated_at?: string
        }
        Relationships: []
      }
      vn_wards: {
        Row: {
          code: string
          created_at: string
          kind: string
          name: string
          name_unaccent: string
          province_code: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          kind?: string
          name: string
          name_unaccent: string
          province_code: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          kind?: string
          name?: string
          name_unaccent?: string
          province_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vn_wards_province_code_fkey"
            columns: ["province_code"]
            isOneToOne: false
            referencedRelation: "vn_provinces"
            referencedColumns: ["code"]
          },
        ]
      }
      zalo_identities: {
        Row: {
          created_at: string
          last_login_at: string | null
          user_id: string
          zalo_user_id: string
        }
        Insert: {
          created_at?: string
          last_login_at?: string | null
          user_id: string
          zalo_user_id: string
        }
        Update: {
          created_at?: string
          last_login_at?: string | null
          user_id?: string
          zalo_user_id?: string
        }
        Relationships: []
      }
      zalo_link_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          email: string | null
          expires_at: string
          user_id: string | null
          zalo_user_id: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          email?: string | null
          expires_at: string
          user_id?: string | null
          zalo_user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          email?: string | null
          expires_at?: string
          user_id?: string | null
          zalo_user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      families_public_safe: {
        Row: {
          clan_id: string | null
          created_at: string | null
          husband_id: string | null
          id: string | null
          spouse_order: number | null
          union_type: string | null
          wife_id: string | null
        }
        Insert: {
          clan_id?: string | null
          created_at?: string | null
          husband_id?: string | null
          id?: string | null
          spouse_order?: number | null
          union_type?: string | null
          wife_id?: string | null
        }
        Update: {
          clan_id?: string | null
          created_at?: string | null
          husband_id?: string | null
          id?: string | null
          spouse_order?: number | null
          union_type?: string | null
          wife_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "families_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_husband_fk"
            columns: ["husband_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_husband_fk"
            columns: ["husband_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_wife_fk"
            columns: ["wife_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_wife_fk"
            columns: ["wife_id"]
            isOneToOne: false
            referencedRelation: "persons_public_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      persons_public_safe: {
        Row: {
          avatar_frame: string | null
          bio: string | null
          birth_date: string | null
          birth_date_precision: string | null
          birth_family_id: string | null
          birth_lunar_day: number | null
          birth_lunar_month: number | null
          birth_lunar_year: number | null
          birth_order: number | null
          birth_place: string | null
          branch_id: string | null
          burial_place: string | null
          clan_id: string | null
          courtesy_name: string | null
          death_anniv_lunar_day: number | null
          death_anniv_lunar_is_leap: boolean | null
          death_anniv_lunar_month: number | null
          death_date: string | null
          death_date_precision: string | null
          death_lunar_day: number | null
          death_lunar_month: number | null
          death_lunar_year: number | null
          full_name: string | null
          full_name_unaccent: string | null
          gender: string | null
          generation: number | null
          id: string | null
          is_living: boolean | null
          is_root: boolean | null
          lifespan_years: number | null
          nickname: string | null
          photo_path: string | null
          posthumous_name: string | null
          role: string | null
        }
        Insert: {
          avatar_frame?: string | null
          bio?: never
          birth_date?: never
          birth_date_precision?: never
          birth_family_id?: string | null
          birth_lunar_day?: never
          birth_lunar_month?: never
          birth_lunar_year?: never
          birth_order?: number | null
          birth_place?: never
          branch_id?: string | null
          burial_place?: never
          clan_id?: string | null
          courtesy_name?: never
          death_anniv_lunar_day?: never
          death_anniv_lunar_is_leap?: boolean | null
          death_anniv_lunar_month?: never
          death_date?: never
          death_date_precision?: never
          death_lunar_day?: never
          death_lunar_month?: never
          death_lunar_year?: never
          full_name?: string | null
          full_name_unaccent?: string | null
          gender?: string | null
          generation?: number | null
          id?: string | null
          is_living?: boolean | null
          is_root?: boolean | null
          lifespan_years?: never
          nickname?: never
          photo_path?: never
          posthumous_name?: never
          role?: never
        }
        Update: {
          avatar_frame?: string | null
          bio?: never
          birth_date?: never
          birth_date_precision?: never
          birth_family_id?: string | null
          birth_lunar_day?: never
          birth_lunar_month?: never
          birth_lunar_year?: never
          birth_order?: number | null
          birth_place?: never
          branch_id?: string | null
          burial_place?: never
          clan_id?: string | null
          courtesy_name?: never
          death_anniv_lunar_day?: never
          death_anniv_lunar_is_leap?: boolean | null
          death_anniv_lunar_month?: never
          death_date?: never
          death_date_precision?: never
          death_lunar_day?: never
          death_lunar_month?: never
          death_lunar_year?: never
          full_name?: string | null
          full_name_unaccent?: string | null
          gender?: string | null
          generation?: number | null
          id?: string | null
          is_living?: boolean | null
          is_root?: boolean | null
          lifespan_years?: never
          nickname?: never
          photo_path?: never
          posthumous_name?: never
          role?: never
        }
        Relationships: [
          {
            foreignKeyName: "persons_birth_family_fk"
            columns: ["birth_family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_birth_family_fk"
            columns: ["birth_family_id"]
            isOneToOne: false
            referencedRelation: "families_public_safe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_branch_fk"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "persons_clan_id_fkey"
            columns: ["clan_id"]
            isOneToOne: false
            referencedRelation: "clans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _inlaw_person_card: {
        Args: {
          hide_living: boolean
          p: Database["public"]["Tables"]["persons"]["Row"]
        }
        Returns: Json
      }
      _person_ancestors: {
        Args: { p_root: string }
        Returns: {
          id: string
        }[]
      }
      _person_descendants: {
        Args: { p_root: string }
        Returns: {
          id: string
        }[]
      }
      acquire_export_slot: { Args: { p_clan: string }; Returns: Json }
      admin_import_giapha: {
        Args: { p_clan_id: string; p_families: Json; p_persons: Json }
        Returns: Json
      }
      admin_set_member_display_name: {
        Args: { p_clan_id: string; p_name: string; p_user_id: string }
        Returns: undefined
      }
      admin_set_member_self_person: {
        Args: {
          p_clan_id: string
          p_person_id: string
          p_user_id: string
          p_verified?: boolean
        }
        Returns: undefined
      }
      admin_wipe_clan_directory: { Args: { p_clan_id: string }; Returns: Json }
      announcements_mark_all_read: { Args: never; Returns: number }
      announcements_unread_count: { Args: never; Returns: number }
      apply_contribution: { Args: { p_id: string }; Returns: undefined }
      assign_existing_parent: {
        Args: { p_parent_id: string; p_person_id: string }
        Returns: string
      }
      assign_existing_spouse: {
        Args: { p_person_id: string; p_spouse_id: string }
        Returns: string
      }
      assign_person_to_family: {
        Args: { p_family_id: string; p_person_id: string }
        Returns: undefined
      }
      bulk_import_persons: {
        Args: { p_finalize?: boolean; payload: Json; target_clan: string }
        Returns: Json
      }
      bump_clan_visit: {
        Args: { p_clan_id: string; p_source: string }
        Returns: undefined
      }
      bump_community_submit_rate: {
        Args: { p_bucket: string }
        Returns: number
      }
      can_edit_clan: { Args: { target_clan: string }; Returns: boolean }
      cancel_export_job: { Args: { p_id: string }; Returns: undefined }
      card_shares_object_clan_member: {
        Args: { object_name: string }
        Returns: boolean
      }
      claim_export_job: { Args: { p_worker: string }; Returns: Json }
      clan_community_summary: { Args: { p_clan_id: string }; Returns: Json }
      clan_map_stats: {
        Args: { p_clan: string; p_include_deceased?: boolean }
        Returns: Json
      }
      clan_pending_faces: { Args: { p_clan_id: string }; Returns: number }
      clan_post_moderate: {
        Args: { p_action: string; p_note?: string; p_post_id: string }
        Returns: undefined
      }
      clan_public_community_stats: {
        Args: { p_clan_id: string }
        Returns: Json
      }
      clan_role: { Args: { target_clan: string }; Returns: string }
      clan_unlinked_count: { Args: { p_clan: string }; Returns: number }
      clan_unlinked_persons: {
        Args: {
          p_clan: string
          p_limit?: number
          p_offset?: number
          p_search?: string
        }
        Returns: {
          avatar_frame: string | null
          bio: string | null
          birth_date: string | null
          birth_date_precision: string | null
          birth_family_id: string | null
          birth_lunar_day: number | null
          birth_lunar_month: number | null
          birth_lunar_year: number | null
          birth_order: number | null
          birth_place: string | null
          branch_id: string | null
          burial_place: string | null
          clan_id: string | null
          courtesy_name: string | null
          death_anniv_lunar_day: number | null
          death_anniv_lunar_is_leap: boolean | null
          death_anniv_lunar_month: number | null
          death_date: string | null
          death_date_precision: string | null
          death_lunar_day: number | null
          death_lunar_month: number | null
          death_lunar_year: number | null
          full_name: string | null
          full_name_unaccent: string | null
          gender: string | null
          generation: number | null
          id: string | null
          is_living: boolean | null
          is_root: boolean | null
          lifespan_years: number | null
          nickname: string | null
          photo_path: string | null
          posthumous_name: string | null
          role: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "persons_public_safe"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      clear_failed_notification: { Args: { p_id: string }; Returns: undefined }
      community_accept_rules: { Args: never; Returns: undefined }
      community_add_comment: {
        Args: { p_body: string; p_parent?: number; p_person: string }
        Returns: number
      }
      community_add_person: {
        Args: {
          p_anchor?: string
          p_birth_place?: string
          p_birth_year?: number
          p_death_year?: number
          p_gender: string
          p_is_living?: boolean
          p_name: string
          p_relation: string
          p_source?: string
        }
        Returns: string
      }
      community_admin_delete_person: {
        Args: { p_detach?: boolean; p_id: string; p_reason: string }
        Returns: undefined
      }
      community_admin_set_roles: { Args: { p_items: Json }; Returns: Json }
      community_admin_unlink: {
        Args: { p_a: string; p_b?: string; p_kind: string }
        Returns: number
      }
      community_admin_upsert_nodes: {
        Args: { p_lock?: boolean; p_nodes: Json }
        Returns: Json
      }
      community_apply_link: {
        Args: { p_a: string; p_b: string; p_kind: string }
        Returns: undefined
      }
      community_assert_member: { Args: never; Returns: undefined }
      community_assert_viewer: { Args: { p_cost?: number }; Returns: undefined }
      community_assert_writer: { Args: never; Returns: undefined }
      community_branch_heads: {
        Args: {
          p_gender?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
        }
        Returns: Json
      }
      community_claim_code_create: { Args: { p_id: string }; Returns: string }
      community_claim_redeem: { Args: { p_code: string }; Returns: string }
      community_clan_import_preferences: {
        Args: { p_clan: string }
        Returns: Json
      }
      community_comments: { Args: { p_person: string }; Returns: Json }
      community_contributor: { Args: { p_public: string }; Returns: Json }
      community_daily_cap: { Args: { p_tier: string }; Returns: number }
      community_delete_comment: { Args: { p_id: number }; Returns: undefined }
      community_descent_ancestors: { Args: { p_query: string }; Returns: Json }
      community_descent_claim_access: {
        Args: { p_clan: string }
        Returns: {
          avatar_frame: string | null
          created_at: string
          data_version: number
          description: string | null
          disabled_features: string[]
          display_death_details: boolean
          display_living_full_dob: boolean
          external_key: string | null
          generation_offset: number
          hide_living_for_nonmembers: boolean
          hide_photos_in_share: boolean
          historical_category: string | null
          id: string
          kind: string
          max_memory_rooms: number
          max_persons: number
          max_users: number
          memory_moderation: string
          name: string
          name_unaccent: string | null
          owner_id: string | null
          person_count: number
          public_show_events: boolean
          public_show_graves: boolean
          public_show_heritage: boolean
          public_show_tree: boolean
          quality_detail: Json | null
          quality_score: number
          quality_scored_at: string | null
          season_theme: string
          share_og_path: string | null
          share_og_style: string | null
          share_og_updated_at: string | null
          share_sections: string[]
          share_show_living: boolean
          theme_background: string | null
          theme_id: string | null
          theme_mode: string
          tree_default_depth: number
          updated_at: string
          visibility: string
        }
        SetofOptions: {
          from: "*"
          to: "clans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      community_descent_claim_exists: {
        Args: { p_clan: string }
        Returns: boolean
      }
      community_descent_claim_remove: {
        Args: { p_clan: string }
        Returns: undefined
      }
      community_descent_claim_set: {
        Args: {
          p_ancestor: string
          p_clan: string
          p_evidence: string
          p_gap: number
        }
        Returns: undefined
      }
      community_descent_claims_list: { Args: never; Returns: Json }
      community_descent_clans: { Args: never; Returns: Json }
      community_descent_eligible: {
        Args: { p: Database["public"]["Tables"]["community_persons"]["Row"] }
        Returns: boolean
      }
      community_descent_import_clan: {
        Args: {
          p_ancestor: string
          p_clan: string
          p_evidence: string
          p_gap: number
        }
        Returns: Json
      }
      community_descent_import_file: {
        Args: {
          p_ancestor: string
          p_clan: string
          p_evidence: string
          p_gap: number
          p_parents: Json
          p_persons: Json
          p_source: string
          p_spouses: Json
        }
        Returns: Json
      }
      community_edit_person: {
        Args: { p_id: string; p_patch: Json; p_reason?: string }
        Returns: undefined
      }
      community_effective_tier: { Args: { p_user: string }; Returns: string }
      community_eras: { Args: { p_per?: number }; Returns: Json }
      community_feed: {
        Args: {
          p_actor?: string
          p_branch?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
        }
        Returns: Json
      }
      community_guest_take: { Args: { p_cost?: number }; Returns: undefined }
      community_import_clan: {
        Args: {
          p_abbreviate_name?: boolean
          p_clan: string
          p_hide_birth_place?: boolean
          p_hide_birth_year?: boolean
          p_include_living?: boolean
          p_living_consent?: boolean
        }
        Returns: Json
      }
      community_import_file: {
        Args: {
          p_dry_run?: boolean
          p_parents?: Json
          p_persons: Json
          p_source?: string
          p_spouses?: Json
        }
        Returns: Json
      }
      community_is_ancestor: {
        Args: { p_anc: string; p_desc: string }
        Returns: boolean
      }
      community_is_moderator: { Args: never; Returns: boolean }
      community_label: { Args: { p_user: string }; Returns: string }
      community_link_proposals: { Args: { p_limit?: number }; Returns: Json }
      community_link_propose: {
        Args: { p_a: string; p_b: string; p_kind: string; p_note?: string }
        Returns: Json
      }
      community_link_resolve: {
        Args: { p_accept: boolean; p_id: number }
        Returns: undefined
      }
      community_mark_notifications_read: { Args: never; Returns: undefined }
      community_mask_of: {
        Args: { p: Database["public"]["Tables"]["community_persons"]["Row"] }
        Returns: string
      }
      community_merge: {
        Args: { p_dup: string; p_keep: string; p_reason?: string }
        Returns: number
      }
      community_mod_comment: {
        Args: { p_action: string; p_id: number }
        Returns: undefined
      }
      community_mod_queue: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: Json
      }
      community_mod_reports: { Args: { p_person: string }; Returns: Json }
      community_mod_resolve: {
        Args: { p_action: string; p_person: string }
        Returns: undefined
      }
      community_mod_restrict: {
        Args: { p_days: number; p_reason?: string; p_user: string }
        Returns: undefined
      }
      community_my_notifications: { Args: { p_limit?: number }; Returns: Json }
      community_norm: { Args: { p_text: string }; Returns: string }
      community_notify: {
        Args: {
          p_comment: number
          p_kind: string
          p_person: string
          p_user: string
        }
        Returns: undefined
      }
      community_origin_fields: {
        Args: {
          p: Database["public"]["Tables"]["persons"]["Row"]
          p_abbreviate: boolean
          p_hide_place: boolean
          p_hide_year: boolean
        }
        Returns: {
          birth_place: string
          birth_year: number
          death_year: number
          full_name: string
        }[]
      }
      community_origin_short_name: { Args: { p_name: string }; Returns: string }
      community_owner_hide: {
        Args: { p_hide: boolean; p_id: string }
        Returns: undefined
      }
      community_person_history: {
        Args: { p_id: string; p_limit?: number }
        Returns: Json
      }
      community_person_roles: { Args: never; Returns: Json }
      community_report_comment: {
        Args: { p_comment: number; p_note?: string; p_reason: string }
        Returns: Json
      }
      community_report_person: {
        Args: { p_note?: string; p_person: string; p_reason: string }
        Returns: Json
      }
      community_revert_edit: { Args: { p_edit: number }; Returns: undefined }
      community_root: { Args: never; Returns: string }
      community_search: {
        Args: {
          p_gender?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
        }
        Returns: Json
      }
      community_set_allowed: {
        Args: { p_allowed: boolean; p_user: string }
        Returns: undefined
      }
      community_set_display_name: {
        Args: { p_name: string }
        Returns: undefined
      }
      community_set_lock: {
        Args: { p_id: string; p_locked: boolean }
        Returns: undefined
      }
      community_set_role: {
        Args: { p_id: string; p_role: string }
        Returns: undefined
      }
      community_set_root: { Args: { p_person: string }; Returns: undefined }
      community_status: { Args: never; Returns: Json }
      community_suggest_duplicates: {
        Args: { p_limit?: number; p_person: string }
        Returns: Json
      }
      community_sync_origin: { Args: { p_clan?: string }; Returns: Json }
      community_take_quota: { Args: { p_cost?: number }; Returns: undefined }
      community_thank: { Args: { p_edit: number }; Returns: undefined }
      community_unmerge: { Args: { p_merge: number }; Returns: undefined }
      community_visible: {
        Args: {
          p: Database["public"]["Tables"]["community_persons"]["Row"]
          p_mod: boolean
          p_uid: string
        }
        Returns: boolean
      }
      community_window: {
        Args: {
          p_center: string
          p_down?: number
          p_limit?: number
          p_up?: number
        }
        Returns: Json
      }
      community_write_role: {
        Args: { p_id: string; p_role: string }
        Returns: undefined
      }
      community_year_of: { Args: { p_date: string }; Returns: number }
      confirm_link_by_token: {
        Args: { p_clan_b: string; p_person_b: string; p_token: string }
        Returns: string
      }
      consume_notification_action: {
        Args: {
          p_action: string
          p_action_token: string
          p_notification_id: string
        }
        Returns: boolean
      }
      count_clan_completion_gaps: {
        Args: { p_clan_id: string }
        Returns: number
      }
      count_clan_todo: { Args: { p_clan_id: string }; Returns: number }
      count_my_blocking_clans: { Args: never; Returns: number }
      create_export_job: {
        Args: { p_clan: string; p_options?: Json }
        Returns: Json
      }
      delete_my_account: { Args: never; Returns: undefined }
      delete_my_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      delete_persons_bulk: {
        Args: { p_clan: string; p_ids: string[] }
        Returns: number
      }
      f_unaccent: { Args: { "": string }; Returns: string }
      fb_page_credentials_status: {
        Args: never
        Returns: {
          hint: string
          is_active: boolean
          last_check_at: string
          last_check_error: string
          last_check_ok: boolean
          page_id: string
          page_name: string
          token_expires_at: string
          updated_at: string
        }[]
      }
      get_clan_completion: {
        Args: { p_clan_id: string }
        Returns: {
          total: number
          with_gaps: number
        }[]
      }
      get_clan_members_info: {
        Args: { target_clan: string }
        Returns: {
          created_at: string
          display_name: string
          invited_by: string
          role: string
          self_person_full_name: string
          self_person_id: string
          self_person_verified: boolean
          user_id: string
        }[]
      }
      get_clan_stats: {
        Args: { target_clan: string }
        Returns: {
          branches: number
          deceased: number
          females: number
          living: number
          males: number
          max_generation: number
          total_persons: number
        }[]
      }
      get_clan_todo_items: {
        Args: {
          p_category: string
          p_clan_id: string
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          birth_year: number
          death_year: number
          full_name: string
          gender: string
          generation: number
          is_living: boolean
          missing: string[]
          person_id: string
          photo_path: string
        }[]
      }
      get_clan_todo_summary: {
        Args: { p_clan_id: string }
        Returns: {
          category: string
          count: number
        }[]
      }
      get_clans_inlaw_links: {
        Args: { p_clan_ids: string[] }
        Returns: {
          clan_id: string
          linked_clan_id: string
          linked_clan_name: string
        }[]
      }
      get_clans_leaderboard_stats: {
        Args: { p_clan_ids: string[] }
        Returns: {
          clan_id: string
          max_generation: number
          persons_30d: number
          persons_total: number
          persons_with_birth: number
        }[]
      }
      get_clans_linked_clans: {
        Args: { p_clan_ids: string[] }
        Returns: {
          clan_id: string
          linked_clan_id: string
          linked_clan_name: string
          relation: string
        }[]
      }
      get_export_job: { Args: { p_id: string }; Returns: Json }
      get_historical_person_extras: {
        Args: { p_person_id: string }
        Returns: {
          bio: string
          birth_lunar_day: number
          birth_lunar_month: number
          birth_lunar_year: number
          birth_place: string
          burial_place: string
          courtesy_name: string
          death_anniv_lunar_day: number
          death_anniv_lunar_month: number
          death_lunar_day: number
          death_lunar_month: number
          death_lunar_year: number
          lifespan_years: number
          nickname: string
          posthumous_name: string
        }[]
      }
      get_inlaw_peer_relatives: {
        Args: { p_link_id: string; p_viewing_clan_id?: string }
        Returns: Json
      }
      get_inlaw_proposal_preview: { Args: { p_link_id: string }; Returns: Json }
      get_link_peek: { Args: { p_link_id: string }; Returns: Json }
      get_notification_by_token: {
        Args: { p_action_token: string; p_notification_id: string }
        Returns: Json
      }
      get_person_adoptive_parents: {
        Args: { p_person_id: string }
        Returns: {
          full_name: string
          person_id: string
          role: string
        }[]
      }
      get_platform_db_stats: { Args: never; Returns: Json }
      get_profile_emails: {
        Args: { user_ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      get_user_activity_stats: { Args: never; Returns: Json }
      global_search: {
        Args: { per_type?: number; q: string }
        Returns: {
          clan_id: string
          clan_name: string
          id: string
          kind: string
          rank: number
          subtitle: string
          title: string
        }[]
      }
      import_gedcom_vn: {
        Args: { payload: Json; target_clan: string }
        Returns: Json
      }
      import_gedcom_vn_layer2: {
        Args: { payload: Json; target_clan: string }
        Returns: Json
      }
      invite_member_by_email: {
        Args: { member_role: string; target_clan: string; target_email: string }
        Returns: Json
      }
      is_caller_suspended: { Args: never; Returns: boolean }
      is_clan_admin: { Args: { target_clan: string }; Returns: boolean }
      is_clan_member: { Args: { target_clan: string }; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      is_public_historical_clan: {
        Args: { p_clan_id: string }
        Returns: boolean
      }
      khoe_register_view: { Args: { p_token: string }; Returns: undefined }
      mark_memory_applied: {
        Args: { p_memory_id: string; p_target: Json }
        Returns: undefined
      }
      merge_persons: {
        Args: { p_loser: string; p_winner: string }
        Returns: Json
      }
      move_clan_mosaic_tile: {
        Args: { p_slot: number; p_tile_id: string }
        Returns: undefined
      }
      my_clan_ids: { Args: never; Returns: string[] }
      notifications_mark_all_read: { Args: never; Returns: number }
      peek_clan_invite: { Args: { p_token: string }; Returns: Json }
      preview_delete_persons: {
        Args: { p_clan: string; p_ids: string[] }
        Returns: Json
      }
      prune_audit_log: { Args: { retention_days?: number }; Returns: number }
      prune_notification_log: {
        Args: { retention_days?: number }
        Returns: number
      }
      prune_notifications: {
        Args: { retention_days?: number }
        Returns: number
      }
      prune_share_view_rate: { Args: never; Returns: undefined }
      purge_orphan_families: {
        Args: { p_dry_run?: boolean; p_min_age?: string }
        Returns: number
      }
      recompute_generation_for_clan: {
        Args: { target_clan: string }
        Returns: undefined
      }
      record_member_visit: { Args: { p_clan_id: string }; Returns: undefined }
      redeem_clan_invite: { Args: { p_token: string }; Returns: string }
      refresh_clan_quality: { Args: never; Returns: number }
      reject_contribution: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: undefined
      }
      release_export_slot: { Args: { p_slot: string }; Returns: undefined }
      resolve_link_token: { Args: { p_token: string }; Returns: Json }
      restore_audit_entry: { Args: { audit_id: string }; Returns: undefined }
      restore_purged_orphan_families: {
        Args: { p_clan?: string }
        Returns: number
      }
      seed_clan_mosaic_from_members: {
        Args: { p_mosaic_id: string }
        Returns: number
      }
      seed_memory_room_from_members: {
        Args: { p_room_id: string }
        Returns: number
      }
      set_my_self_person: {
        Args: { p_clan_id: string; p_person_id: string }
        Returns: undefined
      }
      set_person_todo_excluded: {
        Args: { p_excluded: boolean; p_person_id: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      terms_accept: {
        Args: { p_source?: string; p_version: string }
        Returns: undefined
      }
      terms_my_status: { Args: { p_version: string }; Returns: boolean }
      theme_tokens_valid: { Args: { p: Json }; Returns: boolean }
      unaccent: { Args: { "": string }; Returns: string }
      upsert_my_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: string
      }
      zalo_find_user_id_by_email: { Args: { p_email: string }; Returns: string }
      zalo_purgeable_synthetic_user: {
        Args: { p_keep?: string; p_zalo_id: string }
        Returns: string
      }
      zalo_synthetic_user_id: { Args: { p_zalo_id: string }; Returns: string }
    }
    Enums: {
      announcement_level: "info" | "update" | "warning" | "critical"
      clan_comment_status: "published" | "hidden"
      clan_post_status: "published" | "pending" | "hidden"
      clan_post_type: "news" | "event" | "birth" | "death" | "notice"
      custom_category:
        | "tho_cung"
        | "vong_doi"
        | "le_tet"
        | "le_hoi"
        | "sinh_hoat"
        | "van_khan"
      custom_mandatory: "bat_buoc" | "khuyen_khich" | "dia_phuong"
      custom_origin:
        | "nho_giao"
        | "phat_giao"
        | "dao_mau"
        | "dan_gian"
        | "trung_hoa"
        | "dia_phuong"
      custom_scope: "gia_dinh" | "dong_ho" | "lang_xa" | "ton_giao"
      custom_status: "draft" | "needs_review" | "published"
      feedback_category: "bug" | "idea" | "question" | "other"
      feedback_status: "new" | "seen" | "resolved" | "spam"
      heritage_category: "place" | "custom" | "story" | "artifact"
      heritage_media_kind: "photo" | "audio" | "video"
      heritage_status: "active" | "draft" | "archived"
      resting_place_kind:
        | "grave"
        | "ashes_temple"
        | "columbarium"
        | "scattered"
        | "other"
      resting_place_status: "existing" | "relocated" | "lost"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      announcement_level: ["info", "update", "warning", "critical"],
      clan_comment_status: ["published", "hidden"],
      clan_post_status: ["published", "pending", "hidden"],
      clan_post_type: ["news", "event", "birth", "death", "notice"],
      custom_category: [
        "tho_cung",
        "vong_doi",
        "le_tet",
        "le_hoi",
        "sinh_hoat",
        "van_khan",
      ],
      custom_mandatory: ["bat_buoc", "khuyen_khich", "dia_phuong"],
      custom_origin: [
        "nho_giao",
        "phat_giao",
        "dao_mau",
        "dan_gian",
        "trung_hoa",
        "dia_phuong",
      ],
      custom_scope: ["gia_dinh", "dong_ho", "lang_xa", "ton_giao"],
      custom_status: ["draft", "needs_review", "published"],
      feedback_category: ["bug", "idea", "question", "other"],
      feedback_status: ["new", "seen", "resolved", "spam"],
      heritage_category: ["place", "custom", "story", "artifact"],
      heritage_media_kind: ["photo", "audio", "video"],
      heritage_status: ["active", "draft", "archived"],
      resting_place_kind: [
        "grave",
        "ashes_temple",
        "columbarium",
        "scattered",
        "other",
      ],
      resting_place_status: ["existing", "relocated", "lost"],
    },
  },
} as const
