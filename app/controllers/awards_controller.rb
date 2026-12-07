class AwardsController < ApplicationController
  layout "admin"
  before_action :set_award, only: [:edit, :update, :destroy]
  before_action :get_paper_opts, only: [:new, :edit]
  before_action :authenticate, :except => [:index]

  def index
    @awards = Award.order(pinned: :desc, year: :desc)
    respond_to do |format|
      format.json { render json: @awards }
    end
  end

  # GET /awards/new
  # GET /awards/new.json
  def new
    @award = Award.new
  end

  # GET /awards/1/edit
  def edit
    @award = Award.find(params[:id])
  end

  # POST /awards
  # POST /awards.json
  def create
    @award = Award.new(award_params)

    respond_to do |format|
      if @award.save
        format.js { render json: @award }
        format.json { render json: @award }
      else
        format.js { render json: { error: @award.errors }, status: :unprocessable_entity }
        format.json { render json: { error: @award.errors }, status: :unprocessable_entity }
      end
    end
  end

  # PUT /papers/1
  # PUT /papers/1.json
  def update
    respond_to do |format|
      if @award.update(award_params)
        format.js { render json: @award }
        format.json { render json: @award }
      else
        format.js { render json: { error: @award.errors }, status: :unprocessable_entity }
        format.json { render json: { error: @award.errors }, status: :unprocessable_entity }
      end
    end
  end

  # DELETE /awards/1
  # DELETE /awards/1.json
  def destroy
    @award.destroy

    respond_to do |format|
      format.html { redirect_to admin_path }
      format.json { head :ok }
    end
  end

  protected
    def authenticate
      authenticate_or_request_with_http_basic do |user, password|
        retval = user == ENV['PERSONAL_UN'] && password == ENV['PERSONAL_PASS']
        session[:authenticated] = true if retval
        retval
      end
    end

  private
    # Use callbacks to share common setup or constraints between actions.
    def set_award
      @award = Award.find(params[:id])
    end

    def award_params
      p = params.require(:award).permit(:year, :body, :pinned, :paper_id)
      p[:paper_id] = nil if p[:paper_id].blank? || p[:paper_id].to_i <= 0
      p
    end

    def get_paper_opts
      @paper_opts = [{ id: -1, title: "" }] + Paper.all.map { |p| { id: p.id.to_i, title: p.title } }
    end
end