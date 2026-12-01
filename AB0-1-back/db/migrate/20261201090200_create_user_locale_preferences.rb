# frozen_string_literal: true

class CreateUserLocalePreferences < ActiveRecord::Migration[7.0]
  def change
    create_table :user_locale_preferences do |t|
      t.references :user, null: false, index: { unique: true }, foreign_key: { on_delete: :cascade }
      t.string :email_locale, null: false, default: 'pt-BR'
      t.timestamps
    end
    add_check_constraint :user_locale_preferences,
                         "email_locale IN ('pt-BR', 'en', 'es', 'pt-PT', 'zh-CN')",
                         name: 'user_locale_preferences_email_locale'
  end
end
