# Ações da ingestão de catálogo (G08): somente AdminUser explícito. A segregação entre quem
# aprova e quem aplica é imposta em SolarPanelIngestion::ApplyBatch.
class SolarPanelIngestionPolicy < ApplicationPolicy
  def create?
    admin_user?
  end

  def approve?
    admin_user?
  end

  def apply?
    admin_user?
  end

  def rollback?
    admin_user?
  end

  def show?
    admin_user?
  end

  private

  def admin_user?
    user.is_a?(AdminUser)
  end
end
