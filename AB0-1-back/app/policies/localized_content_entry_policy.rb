# frozen_string_literal: true

class LocalizedContentEntryPolicy < ApplicationPolicy
  def index?
    user.is_a?(AdminUser)
  end

  alias show? index?
  alias publish? index?
  alias revoke? index?

  def create?
    false
  end

  def update?
    user.is_a?(AdminUser) && record.is_a?(LocalizedContentEntry) && record.status == 'draft'
  end

  alias edit? update?
  alias destroy? create?

  class Scope < ApplicationPolicy::Scope
    def resolve
      user.is_a?(AdminUser) ? scope.all : scope.none
    end
  end
end
